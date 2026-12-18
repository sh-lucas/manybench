package com.manybench.products;

import com.manybench.config.DatabaseSettings;
import com.manybench.products.dto.ProductCreateRequest;
import com.manybench.products.dto.ProductUpdateRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Query;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

@Service
public class ProductService {

    private static final String POSTGRES_SEARCH_SQL = """
            SELECT * FROM products
            WHERE to_tsvector('english', name || ' ' || description)
                  @@ plainto_tsquery('english', :q)
            ORDER BY ts_rank(
                to_tsvector('english', name || ' ' || description),
                plainto_tsquery('english', :q)
            ) DESC
            LIMIT :lim
            """;

    private static final String MYSQL_SEARCH_SQL = """
            SELECT * FROM products
            WHERE MATCH(name, description) AGAINST(:q IN NATURAL LANGUAGE MODE)
            LIMIT :lim
            """;

    private final ProductRepository repository;
    private final DatabaseSettings settings;

    @PersistenceContext
    private EntityManager entityManager;

    public ProductService(ProductRepository repository, DatabaseSettings settings) {
        this.repository = repository;
        this.settings = settings;
    }

    @Transactional(readOnly = true)
    public Product getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found"));
    }

    @Transactional(readOnly = true)
    public List<Product> list(int limit, int offset) {
        return entityManager.createQuery("select p from Product p order by p.id asc", Product.class)
                .setFirstResult(offset)
                .setMaxResults(limit)
                .getResultList();
    }

    @Transactional
    public Product create(ProductCreateRequest request) {
        Product product = new Product();
        product.setCategoryId(request.categoryId());
        product.setSku(request.sku());
        product.setName(request.name());
        product.setDescription(request.description());
        product.setPriceCents(request.priceCents());
        product.setStock(request.stock());
        product.setStatus(request.status() == null || request.status().isBlank()
                ? "active"
                : request.status());
        product.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        return repository.save(product);
    }

    @Transactional
    public Product update(Long id, ProductUpdateRequest request) {
        Product product = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found"));

        if (request.name() != null) {
            product.setName(request.name());
        }
        if (request.description() != null) {
            product.setDescription(request.description());
        }
        if (request.priceCents() != null) {
            product.setPriceCents(request.priceCents());
        }
        if (request.stock() != null) {
            product.setStock(request.stock());
        }
        if (request.status() != null) {
            product.setStatus(request.status());
        }
        return product;
    }

    @Transactional
    public void delete(Long id) {
        Product product = repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found"));
        repository.delete(product);
    }

    @Transactional(readOnly = true)
    public List<Product> search(String q, int limit) {
        if (q == null || q.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "q is required");
        }

        String sql = settings.driver().equals("mysql") ? MYSQL_SEARCH_SQL : POSTGRES_SEARCH_SQL;
        Query query = entityManager.createNativeQuery(sql, Product.class);
        query.setParameter("q", q);
        query.setParameter("lim", limit);

        @SuppressWarnings("unchecked")
        List<Product> results = (List<Product>) query.getResultList();
        return results;
    }
}

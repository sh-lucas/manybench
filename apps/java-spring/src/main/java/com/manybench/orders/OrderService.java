package com.manybench.orders;

import com.manybench.orders.dto.OrderCreateRequest;
import com.manybench.orders.dto.OrderWithIoRequest;
import com.manybench.products.Product;
import com.manybench.products.ProductRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class OrderService {

    private static final Pattern AUTH_CODE_PATTERN =
            Pattern.compile("\"auth_code\"\\s*:\\s*\"([^\"]+)\"");

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final HttpClient httpClient;
    private final String mockIoUrl;

    public OrderService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            HttpClient httpClient,
            @Value("${MOCK_IO_URL:http://mock-io:8081/authorize}") String mockIoUrl) {
        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.httpClient = httpClient;
        this.mockIoUrl = mockIoUrl;
    }

    @Transactional
    public Order create(OrderCreateRequest request) {
        int quantity = request.quantity();
        Product product = lockProduct(request.productId());
        ensureStock(product, quantity);

        productRepository.decrementStock(product.getId(), quantity);
        int totalCents = Math.multiplyExact(product.getPriceCents(), quantity);

        return insertOrder(
                request.userId(),
                request.productId(),
                quantity,
                totalCents,
                "confirmed",
                request.notes() == null ? "" : request.notes());
    }

    @Transactional
    public Order createWithIo(OrderWithIoRequest request) {
        int quantity = request.quantity();
        Product product = lockProduct(request.productId());
        ensureStock(product, quantity);

        // Execute the stock-only UPDATE immediately so the row lock and write
        // are really held while the external HTTP call is in flight, without
        // touching indexed columns (preserves PostgreSQL HOT updates).
        productRepository.decrementStock(product.getId(), quantity);

        int delayMs = request.delayMs() == null
                ? 25
                : Math.max(0, Math.min(5000, request.delayMs()));
        String authCode = authorize(delayMs);

        int totalCents = Math.multiplyExact(product.getPriceCents(), quantity);

        return insertOrder(
                request.userId(),
                request.productId(),
                quantity,
                totalCents,
                "confirmed",
                "auth:" + authCode);
    }

    private Product lockProduct(Long productId) {
        return productRepository.findForUpdate(productId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "product not found"));
    }

    private static void ensureStock(Product product, int quantity) {
        if (product.getStock() < quantity) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "insufficient stock");
        }
    }

    private Order insertOrder(
            Long userId,
            Long productId,
            int quantity,
            int totalCents,
            String status,
            String notes) {
        Order order = new Order();
        order.setUserId(userId);
        order.setProductId(productId);
        order.setQuantity(quantity);
        order.setTotalCents(totalCents);
        order.setStatus(status);
        order.setNotes(notes);
        order.setCreatedAt(LocalDateTime.now(ZoneOffset.UTC));
        return orderRepository.save(order);
    }

    private String authorize(int delayMs) {
        String separator = mockIoUrl.contains("?") ? "&" : "?";
        URI uri = URI.create(mockIoUrl + separator + "delay_ms=" + delayMs);
        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(15))
                .GET()
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "mock IO returned HTTP " + response.statusCode());
            }
            Matcher matcher = AUTH_CODE_PATTERN.matcher(response.body());
            return matcher.find() ? matcher.group(1) : "unknown";
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "mock IO call interrupted", exception);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "mock IO call failed", exception);
        }
    }
}

package com.manybench.products;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ProductRepository extends JpaRepository<Product, Long> {

    /**
     * SELECT ... FOR UPDATE on PostgreSQL/MySQL. Must be called inside a
     * transaction.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Product p where p.id = :id")
    Optional<Product> findForUpdate(@Param("id") Long id);

    /**
     * Updates only the stock column so PostgreSQL can perform a HOT update
     * without touching indexed columns or re-indexing search_tsv.
     */
    @Modifying
    @Query("update Product p set p.stock = p.stock - :qty where p.id = :id")
    int decrementStock(@Param("id") Long id, @Param("qty") int qty);
}

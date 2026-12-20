package com.manybench.reports;

import com.manybench.reports.dto.AnalyticsResponse;
import com.manybench.reports.dto.AnalyticsRow;
import com.manybench.reports.dto.ReportResponse;
import com.manybench.reports.dto.ReportRow;
import com.manybench.reports.dto.TopProductRow;
import com.manybench.reports.dto.TopProductsResponse;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService service;

    public ReportController(ReportService service) {
        this.service = service;
    }

    @GetMapping("/orders")
    public ReportResponse orders(
            @RequestParam(name = "region", defaultValue = "us-east") String region,
            @RequestParam(name = "category_slug", defaultValue = "electronics") String categorySlug,
            @RequestParam(name = "status", defaultValue = "confirmed") String status,
            @RequestParam(name = "limit", defaultValue = "50") int limit,
            @RequestParam(name = "offset", defaultValue = "0") int offset) {
        int safeLimit = Math.min(Math.max(limit, 1), 200);
        int safeOffset = Math.max(offset, 0);
        List<ReportRow> items = service.findOrders(region, categorySlug, status, safeLimit, safeOffset);
        return new ReportResponse(items, items.size(), safeLimit, safeOffset);
    }

    @GetMapping("/analytics")
    public AnalyticsResponse analytics(
            @RequestParam(name = "region", defaultValue = "us-east") String region,
            @RequestParam(name = "status", defaultValue = "confirmed") String status) {
        List<AnalyticsRow> categories = service.findAnalytics(region, status);
        return new AnalyticsResponse(region, status, categories, categories.size());
    }

    @GetMapping("/top-products")
    public TopProductsResponse topProducts(
            @RequestParam(name = "tier", defaultValue = "enterprise") String tier,
            @RequestParam(name = "limit", defaultValue = "20") int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 100);
        List<TopProductRow> items = service.findTopProducts(tier, safeLimit);
        return new TopProductsResponse(tier, safeLimit, items, items.size());
    }
}

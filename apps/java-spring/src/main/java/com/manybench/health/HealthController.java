package com.manybench.health;

import com.manybench.config.DatabaseSettings;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class HealthController {

    private final DatabaseSettings settings;

    public HealthController(DatabaseSettings settings) {
        this.settings = settings;
    }

    @GetMapping("/health")
    public HealthResponse health() {
        return new HealthResponse("ok", "java-spring", settings.driver());
    }
}

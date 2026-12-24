package com.manybench.config;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.datasource.init.DatabasePopulatorUtils;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;

/**
 * Applies the canonical schema bundled with the application. Every statement in
 * the scripts uses CREATE ... IF NOT EXISTS, so running it on every boot is
 * idempotent. Runs during bean initialization so DDL completes before the
 * embedded web server starts accepting traffic on /health.
 */
@Component
public class SchemaInitializer implements InitializingBean {

    private final DataSource dataSource;
    private final DatabaseSettings settings;

    public SchemaInitializer(DataSource dataSource, DatabaseSettings settings) {
        this.dataSource = dataSource;
        this.settings = settings;
    }

    @Override
    public void afterPropertiesSet() {
        String location = settings.driver().equals("mysql")
                ? "schemas/mysql.sql"
                : "schemas/postgres.sql";
        Resource script = new ClassPathResource(location);
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator(script);
        populator.setSqlScriptEncoding("UTF-8");
        populator.setContinueOnError(false);
        DatabasePopulatorUtils.execute(populator, dataSource);
    }
}

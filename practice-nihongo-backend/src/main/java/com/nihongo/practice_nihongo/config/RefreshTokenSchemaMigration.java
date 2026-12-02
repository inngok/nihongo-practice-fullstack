package com.nihongo.practice_nihongo.config;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Remove the legacy one-token-per-user constraint without deleting saved sessions. */
@Component
public class RefreshTokenSchemaMigration implements ApplicationRunner {
    private final JdbcTemplate jdbc;

    public RefreshTokenSchemaMigration(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) {
        // Hibernate's ddl-auto=update does not remove obsolete unique constraints.
        // Only the single-column user_id uniqueness is removed; token uniqueness stays.
        var statements = jdbc.queryForList("""
            SELECT format('ALTER TABLE %s DROP CONSTRAINT %I', c.conrelid::regclass, c.conname)
            FROM pg_constraint c
            JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
            WHERE c.conrelid = to_regclass('refresh_tokens')
              AND c.contype = 'u' AND cardinality(c.conkey) = 1
              AND a.attname = 'user_id'
            """, String.class);
        statements.forEach(jdbc::execute);
    }
}

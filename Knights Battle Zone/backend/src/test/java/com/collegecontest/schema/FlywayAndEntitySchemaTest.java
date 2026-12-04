package com.collegecontest.schema;

import com.collegecontest.intercollege.CollegeRanking;
import jakarta.persistence.Entity;
import org.hibernate.boot.Metadata;
import org.hibernate.boot.MetadataSources;
import org.hibernate.boot.model.naming.CamelCaseToUnderscoresNamingStrategy;
import org.hibernate.boot.registry.StandardServiceRegistry;
import org.hibernate.boot.registry.StandardServiceRegistryBuilder;
import org.hibernate.mapping.Column;
import org.hibernate.mapping.Table;
import org.hibernate.tool.schema.spi.SchemaManagementToolCoordinator;
import org.junit.jupiter.api.Test;
import org.springframework.boot.orm.jpa.hibernate.SpringImplicitNamingStrategy;
import org.springframework.context.annotation.ClassPathScanningCandidateComponentProvider;
import org.springframework.core.type.filter.AnnotationTypeFilter;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.*;

class FlywayAndEntitySchemaTest {

    private static Metadata buildMysqlMetadata(StandardServiceRegistry registry) throws ClassNotFoundException {
        ClassPathScanningCandidateComponentProvider scanner =
                new ClassPathScanningCandidateComponentProvider(false);
        scanner.addIncludeFilter(new AnnotationTypeFilter(Entity.class));

        MetadataSources sources = new MetadataSources(registry);
        for (var bd : scanner.findCandidateComponents("com.collegecontest")) {
            sources.addAnnotatedClass(Class.forName(bd.getBeanClassName()));
        }
        return sources.buildMetadata();
    }

    @Test
    void migrationsCoverAllJpaEntitiesAndColumnsWithoutMysql8SyntaxErrors() throws Exception {
        Path migrationDir = Path.of("src/main/resources/db/migration");
        assertTrue(Files.isDirectory(migrationDir), "Flyway migration directory must exist");

        List<Path> migrationFiles;
        try (Stream<Path> s = Files.list(migrationDir)) {
            migrationFiles = s.filter(p -> p.toString().endsWith(".sql"))
                    .sorted(Comparator.comparing(p -> p.getFileName().toString()))
                    .toList();
        }
        assertFalse(migrationFiles.isEmpty(), "Flyway migrations must not be empty");

        StringBuilder allMigrationSql = new StringBuilder();
        for (Path file : migrationFiles) {
            String sql = Files.readString(file);
            String lower = sql.toLowerCase(Locale.ROOT);
            assertFalse(lower.contains("create index if not exists"),
                    file.getFileName() + " contains invalid MySQL 8 syntax: CREATE INDEX IF NOT EXISTS");
            assertFalse(lower.contains("add column if not exists"),
                    file.getFileName() + " contains invalid MySQL 8 syntax: ADD COLUMN IF NOT EXISTS");
            allMigrationSql.append(sql).append('\n');
        }

        Path schemaSql = Path.of("src/main/resources/schema.sql");
        if (Files.exists(schemaSql)) {
            String schemaContent = Files.readString(schemaSql).toLowerCase(Locale.ROOT);
            assertFalse(schemaContent.contains("add column if not exists"),
                    "schema.sql contains invalid MySQL 8 syntax: ADD COLUMN IF NOT EXISTS");
            assertFalse(Pattern.compile("(?m)^\\s*use\\s+`?contestdb`?\\s*;").matcher(schemaContent).find(),
                    "schema.sql must not hardcode USE contestdb");
        }

        Map<String, Set<String>> sqlTables = extractCreateTableColumns(allMigrationSql.toString());

        StandardServiceRegistry registry = new StandardServiceRegistryBuilder()
                .applySetting("hibernate.dialect", "org.hibernate.dialect.MySQLDialect")
                .applySetting("jakarta.persistence.database-product-name", "MySQL")
                .applySetting("jakarta.persistence.database-major-version", "8")
                .applySetting("jakarta.persistence.database-minor-version", "0")
                .applySetting("hibernate.physical_naming_strategy", CamelCaseToUnderscoresNamingStrategy.class.getName())
                .applySetting("hibernate.implicit_naming_strategy", SpringImplicitNamingStrategy.class.getName())
                .build();

        try {
            Metadata metadata = buildMysqlMetadata(registry);
            List<String> missing = new ArrayList<>();

            for (var ns : metadata.getDatabase().getNamespaces()) {
                for (Table table : ns.getTables()) {
                    if (!table.isPhysicalTable()) {
                        continue;
                    }
                    String tableName = table.getName().toLowerCase(Locale.ROOT);
                    Set<String> cols = sqlTables.get(tableName);
                    if (cols == null) {
                        missing.add("Missing table: " + tableName);
                        continue;
                    }
                    for (Column col : table.getColumns()) {
                        String colName = col.getName().replace("`", "").toLowerCase(Locale.ROOT);
                        if (!cols.contains(colName)) {
                            missing.add("Missing column: " + tableName + "." + colName);
                        }
                    }
                }
            }

            assertTrue(missing.isEmpty(), "Flyway migrations missing entities/columns:\n" + String.join("\n", missing));
        } finally {
            StandardServiceRegistryBuilder.destroy(registry);
        }
    }

    @Test
    void collegeRankingMonthColumnIsQuotedAndH2DdlSucceeds() throws Exception {
        var field = CollegeRanking.class.getDeclaredField("month");
        jakarta.persistence.Column colAnn = field.getAnnotation(jakarta.persistence.Column.class);
        assertNotNull(colAnn, "CollegeRanking.month should be annotated with @Column");
        assertEquals("`month`", colAnn.name(), "CollegeRanking.month column should be quoted");

        String jdbcUrl = "jdbc:h2:mem:schema_validate_test;DB_CLOSE_DELAY=-1";
        StandardServiceRegistry registry = new StandardServiceRegistryBuilder()
                .applySetting("hibernate.connection.driver_class", "org.h2.Driver")
                .applySetting("hibernate.connection.url", jdbcUrl)
                .applySetting("hibernate.connection.username", "sa")
                .applySetting("hibernate.connection.password", "")
                .applySetting("hibernate.physical_naming_strategy", CamelCaseToUnderscoresNamingStrategy.class.getName())
                .applySetting("hibernate.implicit_naming_strategy", SpringImplicitNamingStrategy.class.getName())
                .build();

        try {
            Metadata metadata = buildMysqlMetadata(registry);

            Map<String, Object> createSettings = new HashMap<>();
            createSettings.put("jakarta.persistence.schema-generation.database.action", "create");
            SchemaManagementToolCoordinator.process(metadata, registry, createSettings, action -> {});

            try (Connection conn = DriverManager.getConnection(jdbcUrl, "sa", "")) {
                try (ResultSet rs = conn.getMetaData().getColumns(null, null, "COLLEGE_RANKINGS", null)) {
                    Set<String> cols = new HashSet<>();
                    while (rs.next()) {
                        cols.add(rs.getString("COLUMN_NAME").toLowerCase(Locale.ROOT));
                    }
                    assertTrue(cols.contains("month"), "college_rankings.month column must exist in H2");
                    assertTrue(cols.contains("rank"), "college_rankings.rank column must exist in H2");
                }
                try (var stmt = conn.createStatement();
                     var rs = stmt.executeQuery("SELECT \"month\", \"rank\" FROM college_rankings")) {
                    assertFalse(rs.next());
                }
            }
        } finally {
            StandardServiceRegistryBuilder.destroy(registry);
        }
    }

    private static Map<String, Set<String>> extractCreateTableColumns(String sql) {
        Map<String, Set<String>> result = new HashMap<>();
        Pattern tablePattern = Pattern.compile(
                "(?is)CREATE\\s+TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?`?([a-zA-Z0-9_]+)`?\\s*\\((.*?)\\)\\s*(?:ENGINE\\s*=|;)");
        Matcher m = tablePattern.matcher(sql);
        while (m.find()) {
            String tableName = m.group(1).toLowerCase(Locale.ROOT);
            String body = m.group(2);
            Set<String> cols = result.computeIfAbsent(tableName, k -> new HashSet<>());
            for (String rawLine : body.split("\\r?\\n")) {
                String line = rawLine.trim();
                if (line.isEmpty() || line.startsWith("--")) {
                    continue;
                }
                String upper = line.toUpperCase(Locale.ROOT);
                if (upper.startsWith("PRIMARY KEY")
                        || upper.startsWith("UNIQUE ")
                        || upper.startsWith("KEY ")
                        || upper.startsWith("INDEX ")
                        || upper.startsWith("CONSTRAINT ")) {
                    continue;
                }
                Matcher colMatcher = Pattern.compile("^`?([a-zA-Z0-9_]+)`?\\s+").matcher(line);
                if (colMatcher.find()) {
                    cols.add(colMatcher.group(1).toLowerCase(Locale.ROOT));
                }
            }
        }
        return result;
    }
}

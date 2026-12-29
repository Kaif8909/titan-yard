CREATE TABLE IF NOT EXISTS staff_users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    display_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('owner', 'staff') NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS business_settings (
    id TINYINT UNSIGNED PRIMARY KEY CHECK (id = 1),
    address VARCHAR(255) NULL,
    email VARCHAR(254) NULL,
    phone VARCHAR(40) NULL,
    hours VARCHAR(500) NULL,
    currency CHAR(3) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    locale VARCHAR(35) NOT NULL,
    business_timezone VARCHAR(64) NOT NULL,
    is_demo BOOLEAN NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS plans (
    id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500) NOT NULL,
    monthly_minor INT UNSIGNED NOT NULL CHECK (monthly_minor > 0),
    annual_minor INT UNSIGNED NOT NULL CHECK (annual_minor > 0),
    currency CHAR(3) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    minor_unit TINYINT UNSIGNED NOT NULL CHECK (minor_unit <= 3),
    sort_order SMALLINT UNSIGNED NOT NULL,
    is_recommended BOOLEAN NOT NULL DEFAULT FALSE,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX plans_public_order (is_published, sort_order, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS plan_features (
    plan_id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    kind ENUM('included', 'excluded', 'comparison') NOT NULL,
    feature_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    label VARCHAR(255) NOT NULL,
    comparison_value VARCHAR(100) NULL,
    sort_order SMALLINT UNSIGNED NOT NULL,
    PRIMARY KEY (plan_id, kind, feature_key),
    FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE,
    INDEX feature_display_order (plan_id, kind, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS faq_entries (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(100) NOT NULL UNIQUE,
    question VARCHAR(255) NOT NULL,
    answer TEXT NOT NULL,
    sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    INDEX faq_public_order (is_published, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

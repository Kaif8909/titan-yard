CREATE TABLE IF NOT EXISTS members (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    member_number VARCHAR(40) NOT NULL UNIQUE,
    enquiry_id BIGINT UNSIGNED NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    phone VARCHAR(40) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (enquiry_id) REFERENCES enquiries(id),
    INDEX members_email (email),
    INDEX members_name (name),
    INDEX members_date (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS memberships (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    membership_number VARCHAR(40) NOT NULL UNIQUE,
    retry_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    member_id BIGINT UNSIGNED NOT NULL,
    plan_id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    agreed_plan_name VARCHAR(100) NOT NULL,
    agreed_amount_minor INT UNSIGNED NOT NULL,
    agreed_currency CHAR(3) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    agreed_minor_unit TINYINT UNSIGNED NOT NULL CHECK (agreed_minor_unit <= 3),
    billing_period ENUM('monthly', 'annual') NOT NULL,
    starts_on DATE NOT NULL,
    ends_on DATE NULL,
    status VARCHAR(24) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (ends_on IS NULL OR ends_on >= starts_on),
    FOREIGN KEY (member_id) REFERENCES members(id),
    FOREIGN KEY (plan_id) REFERENCES plans(id),
    INDEX memberships_member_status (member_id, status),
    INDEX memberships_expiry (status, ends_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS payments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    receipt_number VARCHAR(40) NOT NULL UNIQUE,
    retry_id VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
    membership_id BIGINT UNSIGNED NOT NULL,
    recorded_by BIGINT UNSIGNED NOT NULL,
    amount_minor INT UNSIGNED NOT NULL CHECK (amount_minor > 0),
    currency CHAR(3) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    minor_unit TINYINT UNSIGNED NOT NULL CHECK (minor_unit <= 3),
    paid_at DATETIME NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (membership_id) REFERENCES memberships(id),
    FOREIGN KEY (recorded_by) REFERENCES staff_users(id),
    INDEX payments_membership_date (membership_id, paid_at),
    INDEX payments_date (paid_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- statement
CREATE TABLE IF NOT EXISTS audit_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    staff_user_id BIGINT UNSIGNED NULL,
    event_type VARCHAR(80) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_reference VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_user_id) REFERENCES staff_users(id),
    INDEX audit_type_date (event_type, created_at),
    INDEX audit_entity_date (entity_type, entity_reference, created_at),
    INDEX audit_date (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

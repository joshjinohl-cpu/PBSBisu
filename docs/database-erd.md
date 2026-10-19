# PBS BISU entity relationship diagrams

> Current state (2026-10-18): see [Database and localhost completion report](database-security-completion-report.md). The final schema has 28 tables with RLS enabled; older counts and remaining-work notes below describe the earlier audit stage.

Generated from the verified live public-schema metadata captured on 18 October 2026. All 41 foreign keys are shown across four domain diagrams. Entities can appear in several diagrams to show cross-domain references. PK = primary key; FK = foreign key. A circle indicates optionality; a crow foot indicates many. Dotted lines indicate non-identifying relationships.

## Accounts and academic profiles

```mermaid
erDiagram
    courses {
        int4 course_id PK
    }
    departments {
        int4 department_id PK
    }
    faculty_profiles {
        int4 profile_id PK
        int4 user_id FK
        int4 department_id FK
    }
    notifications {
        uuid notification_id PK
        int4 user_id FK
    }
    settings {
        int4 id PK
    }
    student_profiles {
        int4 profile_id PK
        int4 user_id FK
        int4 course_id FK
        int4 year_level_id FK
    }
    user_roles {
        int4 user_role_id PK
    }
    users {
        int4 user_id PK
        int4 user_role_id FK
    }
    year_levels {
        int4 year_level_id PK
    }
    departments |o..o{ faculty_profiles : "department_id"
    users ||..o| faculty_profiles : "user_id"
    users |o..o{ notifications : "user_id"
    users ||..o| student_profiles : "user_id"
    year_levels |o..o{ student_profiles : "year_level_id"
    courses |o..o{ student_profiles : "course_id"
    user_roles |o..o{ users : "user_role_id"
```

## Catalog, orders and stock

```mermaid
erDiagram
    inventory_log {
        int8 inventory_log_id PK
        int8 product_id FK
        int8 performed_by FK
        int4 order_id FK
    }
    orders {
        int8 order_id PK
        int4 user_id FK
        int4 status_type_id FK
        int4 payment_method_id FK
        int4 payment_status_type_id FK
        int4 delivery_status_id FK
    }
    orders_details {
        int8 order_details_id PK
        int8 order_id FK
        int4 product_id FK
    }
    payment_methods {
        int4 payment_method_id PK
    }
    product_category {
        int8 product_category_id PK
    }
    products {
        int4 product_id PK
        int8 category_id FK
    }
    reservations {
        uuid reservation_id PK
        int4 user_id FK
        int4 product_id FK
        int4 order_id FK
        int4 status_type_id FK
        int4 payment_method_id FK
        int4 payment_status_type_id FK
    }
    status_types {
        int4 status_type_id PK
    }
    users {
        int4 user_id PK
        int4 user_role_id FK
    }
    orders |o..o{ inventory_log : "order_id"
    products |o..o{ inventory_log : "product_id"
    users |o..o{ inventory_log : "performed_by"
    users |o..o{ orders : "user_id"
    payment_methods |o..o{ orders : "payment_method_id"
    status_types |o..o{ orders : "payment_status_type_id"
    status_types |o..o{ orders : "status_type_id"
    status_types |o..o{ orders : "delivery_status_id"
    orders |o..o{ orders_details : "order_id"
    products |o..o{ orders_details : "product_id"
    product_category |o..o{ products : "category_id"
    orders |o..o{ reservations : "order_id"
    payment_methods |o..o{ reservations : "payment_method_id"
    status_types |o..o{ reservations : "payment_status_type_id"
    status_types |o..o{ reservations : "status_type_id"
    products |o..o{ reservations : "product_id"
    users |o..o{ reservations : "user_id"
```

## Announcements, services and feedback

```mermaid
erDiagram
    announcement_types {
        int4 announcement_type_id PK
    }
    announcements {
        uuid announcement_id PK
        int8 product_id FK
        int4 announcement_type_id FK
        int4 status_type_id FK
        int4 service_id FK
    }
    auxiliary_services {
        int8 id PK
        int4 service_category_id FK
    }
    orders {
        int8 order_id PK
        int4 user_id FK
        int4 status_type_id FK
        int4 payment_method_id FK
        int4 payment_status_type_id FK
        int4 delivery_status_id FK
    }
    products {
        int4 product_id PK
        int8 category_id FK
    }
    ratings {
        int4 id PK
        int4 user_id FK
        int4 order_id FK
        int4 service_inquiry_id FK
    }
    service_categories {
        int4 service_category_id PK
    }
    service_inquiries {
        int8 id PK
        int8 user_id FK
        int8 service_id FK
        int4 status_type_id FK
    }
    status_types {
        int4 status_type_id PK
    }
    users {
        int4 user_id PK
        int4 user_role_id FK
    }
    auxiliary_services |o..o{ announcements : "service_id"
    announcement_types |o..o{ announcements : "announcement_type_id"
    products |o..o{ announcements : "product_id"
    status_types |o..o{ announcements : "status_type_id"
    service_categories |o..o{ auxiliary_services : "service_category_id"
    orders |o..o{ ratings : "order_id"
    service_inquiries |o..o{ ratings : "service_inquiry_id"
    users ||..o{ ratings : "user_id"
    status_types |o..o{ service_inquiries : "status_type_id"
    auxiliary_services ||..o{ service_inquiries : "service_id"
    users ||..o{ service_inquiries : "user_id"
```

## Credit, receipts and reporting periods

```mermaid
erDiagram
    credits {
        int4 id PK
        int4 user_id FK
        int4 order_id FK
        int4 school_year_id FK
    }
    cutoffs {
        int4 id PK
        int4 school_year_id FK
    }
    orders {
        int8 order_id PK
        int4 user_id FK
        int4 status_type_id FK
        int4 payment_method_id FK
        int4 payment_status_type_id FK
        int4 delivery_status_id FK
    }
    receipts {
        int4 id PK
        int4 order_id FK
        int4 issued_by_id FK
    }
    school_years {
        int4 school_year_id PK
    }
    users {
        int4 user_id PK
        int4 user_role_id FK
    }
    orders |o..o{ credits : "order_id"
    school_years |o..o{ credits : "school_year_id"
    users |o..o{ credits : "user_id"
    school_years |o..o{ cutoffs : "school_year_id"
    users |o..o{ receipts : "issued_by_id"
    orders |o..o{ receipts : "order_id"
```

The singleton settings table intentionally has no foreign key. Receipt text fields are historical snapshots; they are not implied relationships to lookup tables. Legacy users.role_id and receipts.issued_by are not FK relationships and are omitted from these diagrams.

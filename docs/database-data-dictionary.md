# PBS BISU database data dictionary

> Current state (2026-10-18): see [Database and localhost completion report](database-security-completion-report.md). The final schema has 28 tables with RLS enabled; older counts and remaining-work notes below describe the earlier audit stage.

Source: live public-schema metadata captured on 18 October 2026 after integrity hardening. Includes all 27 base tables; views are listed separately. No business data or password values are included.

## announcement_types

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| announcement_type_id | integer | NO | PRIMARY KEY (announcement_type_id) | nextval('announcement_types_announcement_type_id_seq'::regclass) |
| type_name | character varying(100) | NO | UNIQUE (type_name) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## announcements

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| announcement_id | uuid | NO | PRIMARY KEY (announcement_id) | gen_random_uuid() |
| title | text | NO |  |  |
| message | text | YES |  |  |
| available_date | date | YES |  |  |
| created_at | timestamp with time zone | YES |  | now() |
| product_id | bigint | YES | FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE SET NULL |  |
| is_reservation_enabled | boolean | YES |  | false |
| max_reservation_limit | integer | YES |  |  |
| preorder_deadline | timestamp with time zone | YES |  |  |
| is_deleted | boolean | YES |  | false |
| deleted_at | timestamp with time zone | YES |  |  |
| announcement_type_id | integer | YES | FOREIGN KEY (announcement_type_id) REFERENCES announcement_types(announcement_type_id) |  |
| status_type_id | integer | YES | FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id) |  |
| service_id | integer | YES | FOREIGN KEY (service_id) REFERENCES auxiliary_services(id) |  |
| target_audience | character varying | YES |  | 'all'::character varying |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## auxiliary_services

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | bigint | NO | PRIMARY KEY (id) |  |
| name | text | NO |  |  |
| description | text | YES |  |  |
| price | numeric | NO |  | 0 |
| created_at | timestamp with time zone | YES |  | now() |
| image_url | text | YES |  |  |
| is_deleted | boolean | YES |  | false |
| deleted_at | timestamp with time zone | YES |  |  |
| service_category_id | integer | YES | FOREIGN KEY (service_category_id) REFERENCES service_categories(service_category_id) |  |
| variants | jsonb | YES |  | '[]'::jsonb |

Validation: `CHECK ((price >= (0)::numeric))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## courses

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| course_id | integer | NO | PRIMARY KEY (course_id) | nextval('courses_course_id_seq'::regclass) |
| course_name | text | NO |  |  |
| college | text | NO |  |  |
| created_at | timestamp with time zone | YES |  | now() |

RLS: **enabled**. See the defense guide for the unresolved access-control limitations.

## credits

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | integer | NO | PRIMARY KEY (id) | nextval('credits_id_seq'::regclass) |
| user_id | integer | YES | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE |  |
| order_id | integer | YES | FOREIGN KEY (order_id) REFERENCES orders(order_id) |  |
| credit_date | date | NO |  | CURRENT_DATE |
| amount_paid | numeric(12,2) | YES |  | 0 |
| is_paid | boolean | YES |  | false |
| paid_date | date | YES |  |  |
| notes | text | YES |  |  |
| school_year_id | integer | YES | FOREIGN KEY (school_year_id) REFERENCES school_years(school_year_id) |  |
| created_at | timestamp with time zone | YES |  | now() |
| product_name | text | YES |  |  |
| quantity | numeric | YES |  | 0 |
| unit | text | YES |  | 'kg'::text |
| unit_price | numeric | YES |  | 0 |
| total_amount | numeric | YES |  | 0 |

Validation: `CHECK ((amount_paid >= (0)::numeric))`; `CHECK ((unit_price >= (0)::numeric))`; `CHECK ((quantity >= (0)::numeric))`; `CHECK ((total_amount >= (0)::numeric))`.

RLS: **enabled**. See the defense guide for the unresolved access-control limitations.

## cutoffs

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | integer | NO | PRIMARY KEY (id) | nextval('cutoffs_id_seq'::regclass) |
| cutoff_name | text | NO |  |  |
| start_date | date | NO |  |  |
| end_date | date | NO |  |  |
| school_year_id | integer | YES | FOREIGN KEY (school_year_id) REFERENCES school_years(school_year_id) |  |
| status | text | YES |  | 'open'::text |
| notes | text | YES |  |  |
| created_at | timestamp with time zone | YES |  | now() |
| cutoff_time | time without time zone | YES |  | '16:00:00'::time without time zone |

Validation: `CHECK ((end_date >= start_date))`; `CHECK ((status = ANY (ARRAY['open'::text, 'closed'::text])))`.

RLS: **enabled**. See the defense guide for the unresolved access-control limitations.

## departments

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| department_id | integer | NO | PRIMARY KEY (department_id) | nextval('departments_department_id_seq'::regclass) |
| department_name | character varying(100) | NO | UNIQUE (department_name) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## faculty_profiles

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| profile_id | integer | NO | PRIMARY KEY (profile_id) | nextval('faculty_profiles_profile_id_seq'::regclass) |
| user_id | integer | NO | UNIQUE (user_id); FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE |  |
| employee_id | character varying(50) | YES | UNIQUE (employee_id) | NULL::character varying |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |
| department_id | integer | YES | FOREIGN KEY (department_id) REFERENCES departments(department_id) |  |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## inventory_log

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| inventory_log_id | bigint | NO | PRIMARY KEY (inventory_log_id) |  |
| product_id | bigint | YES | FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE |  |
| quantity_change | bigint | NO |  |  |
| action | text | YES |  |  |
| log_date | timestamp with time zone | YES |  | now() |
| performed_by | bigint | YES | FOREIGN KEY (performed_by) REFERENCES users(user_id) ON DELETE SET NULL |  |
| order_id | integer | YES | FOREIGN KEY (order_id) REFERENCES orders(order_id) |  |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## notifications

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| notification_id | uuid | NO | PRIMARY KEY (notification_id) | gen_random_uuid() |
| user_id | integer | YES | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE |  |
| title | text | NO |  |  |
| message | text | NO |  |  |
| is_read | boolean | YES |  | false |
| created_at | timestamp with time zone | YES |  | now() |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## orders

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| order_id | bigint | NO | PRIMARY KEY (order_id) |  |
| user_id | integer | YES | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL |  |
| order_date | timestamp with time zone | YES |  | now() |
| total_amount | numeric(10,2) | YES |  | 0.00 |
| created_at | timestamp with time zone | YES |  | now() |
| reference_number | text | YES |  |  |
| delivery_address | text | YES |  |  |
| contact_number | text | YES |  |  |
| notes | text | YES |  |  |
| is_deleted | boolean | YES |  | false |
| deleted_at | timestamp with time zone | YES |  |  |
| status_type_id | integer | YES | FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id) |  |
| payment_method_id | integer | YES | FOREIGN KEY (payment_method_id) REFERENCES payment_methods(payment_method_id) |  |
| payment_status_type_id | integer | YES | FOREIGN KEY (payment_status_type_id) REFERENCES status_types(status_type_id) |  |
| delivery_status_id | integer | YES | FOREIGN KEY (delivery_status_id) REFERENCES status_types(status_type_id) |  |
| delivery_status | text | YES |  | 'pending'::text |
| shipping_fee | numeric | YES |  | 0 |

Validation: `CHECK ((shipping_fee >= (0)::numeric))`; `CHECK ((total_amount >= (0)::numeric))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## orders_details

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| order_details_id | bigint | NO | PRIMARY KEY (order_details_id) |  |
| order_id | bigint | YES | FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE |  |
| product_id | integer | YES | FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE SET NULL |  |
| sub_total | numeric(10,2) | NO |  |  |
| quantity | integer | NO |  | 1 |
| unit_price | numeric | NO |  | 0 |
| order_name | text | YES |  |  |

Validation: `CHECK ((unit_price >= (0)::numeric))`; `CHECK ((quantity > 0))`; `CHECK ((sub_total >= (0)::numeric))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## payment_methods

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| payment_method_id | integer | NO | PRIMARY KEY (payment_method_id) | nextval('payment_methods_payment_method_id_seq'::regclass) |
| method_name | character varying(50) | NO | UNIQUE (method_name) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## product_category

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| product_category_id | bigint | NO | PRIMARY KEY (product_category_id) | nextval('product_category_product_category_id_seq'::regclass) |
| category_name | text | NO | UNIQUE (category_name) |  |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## products

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| product_id | integer | NO | PRIMARY KEY (product_id) |  |
| product_name | text | NO |  |  |
| stock_quantity | integer | YES |  | 0 |
| price | numeric(10,2) | NO |  |  |
| image_url | text | YES |  |  |
| unit | text | YES |  |  |
| description | text | YES |  |  |
| harvest_date | date | YES |  |  |
| category_id | bigint | YES | FOREIGN KEY (category_id) REFERENCES product_category(product_category_id) |  |
| is_deleted | boolean | NO |  | false |
| deleted_at | timestamp with time zone | YES |  |  |
| updated_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |
| is_active | boolean | YES |  | true |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |
| cost_price | numeric | YES |  | 0 |
| expiration_date | date | YES |  |  |

Validation: `CHECK ((cost_price >= (0)::numeric))`; `CHECK ((price >= (0)::numeric))`; `CHECK ((stock_quantity >= 0))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## ratings

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | integer | NO | PRIMARY KEY (id) | nextval('ratings_id_seq'::regclass) |
| user_id | integer | NO | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE |  |
| order_id | integer | YES | FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE SET NULL |  |
| service_inquiry_id | integer | YES | FOREIGN KEY (service_inquiry_id) REFERENCES service_inquiries(id) ON DELETE SET NULL |  |
| stars | integer | NO |  |  |
| comment | text | YES |  | ''::text |
| created_at | timestamp with time zone | YES |  | now() |

Validation: `CHECK (((stars >= 1) AND (stars <= 5)))`.

Conditional uniqueness: `CREATE UNIQUE INDEX ratings_user_inquiry_unique ON public.ratings USING btree (user_id, service_inquiry_id) WHERE (service_inquiry_id IS NOT NULL)`; `CREATE UNIQUE INDEX ratings_user_order_unique ON public.ratings USING btree (user_id, order_id) WHERE (order_id IS NOT NULL)`.

RLS: **enabled**. See the defense guide for the unresolved access-control limitations.

## receipts

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | integer | NO | PRIMARY KEY (id) | nextval('receipts_id_seq'::regclass) |
| order_id | integer | YES | FOREIGN KEY (order_id) REFERENCES orders(order_id) |  |
| receipt_number | text | NO | UNIQUE (receipt_number) |  |
| issued_date | timestamp with time zone | YES |  | now() |
| amount | numeric(12,2) | NO |  |  |
| issued_by | uuid | YES |  |  |
| notes | text | YES |  |  |
| created_at | timestamp with time zone | YES |  | now() |
| customer_name | text | YES |  |  |
| items_summary | text | YES |  |  |
| payment_method | text | YES |  |  |
| issued_by_id | integer | YES | FOREIGN KEY (issued_by_id) REFERENCES users(user_id) ON DELETE SET NULL |  |

Validation: `CHECK ((amount >= (0)::numeric))`.

RLS: **enabled**. See the defense guide for the unresolved access-control limitations.

## reservations

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| reservation_id | uuid | NO | PRIMARY KEY (reservation_id) | gen_random_uuid() |
| user_id | integer | YES | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE |  |
| product_id | integer | YES | FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE CASCADE |  |
| quantity | integer | NO |  |  |
| pickup_date | timestamp with time zone | YES |  |  |
| created_at | timestamp with time zone | YES |  | now() |
| is_deleted | boolean | YES |  | false |
| deleted_at | timestamp with time zone | YES |  |  |
| order_id | integer | YES | FOREIGN KEY (order_id) REFERENCES orders(order_id) |  |
| status_type_id | integer | YES | FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id) |  |
| payment_method_id | integer | YES | FOREIGN KEY (payment_method_id) REFERENCES payment_methods(payment_method_id) |  |
| payment_status_type_id | integer | YES | FOREIGN KEY (payment_status_type_id) REFERENCES status_types(status_type_id) |  |
| admin_schedule | text | YES |  |  |

Validation: `CHECK ((quantity > 0))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## school_years

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| school_year_id | integer | NO | PRIMARY KEY (school_year_id) | nextval('school_years_school_year_id_seq'::regclass) |
| year_label | character varying(20) | NO |  |  |
| start_date | date | NO |  |  |
| end_date | date | NO |  |  |
| is_active | boolean | YES |  | false |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

Validation: `CHECK ((end_date >= start_date))`.

Conditional uniqueness: `CREATE UNIQUE INDEX school_years_one_active ON public.school_years USING btree (is_active) WHERE (is_active IS TRUE)`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## service_categories

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| service_category_id | integer | NO | PRIMARY KEY (service_category_id) | nextval('service_categories_service_category_id_seq'::regclass) |
| category_name | character varying(100) | NO | UNIQUE (category_name) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## service_inquiries

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | bigint | NO | PRIMARY KEY (id) |  |
| user_id | bigint | NO | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE |  |
| service_id | bigint | NO | FOREIGN KEY (service_id) REFERENCES auxiliary_services(id) ON DELETE CASCADE |  |
| quantity | integer | YES |  | 1 |
| notes | text | YES |  |  |
| created_at | timestamp with time zone | YES |  | now() |
| status_type_id | integer | YES | FOREIGN KEY (status_type_id) REFERENCES status_types(status_type_id) |  |

Validation: `CHECK ((quantity > 0))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## settings

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| id | integer | NO | PRIMARY KEY (id) | 1 |
| updated_at | timestamp with time zone | YES |  | now() |
| store_name | text | YES |  | 'PBS BISU Candijay'::text |
| tagline | text | YES |  | 'Production and Business Services'::text |
| address | text | YES |  | 'BISU Candijay Campus, Bohol'::text |
| phone | text | YES |  | '+63 912 345 6789'::text |
| email | text | YES |  | 'pbs@bisu.edu.ph'::text |
| website | text | YES |  | 'https://bisu.edu.ph'::text |
| notif_new_order | boolean | YES |  | true |
| notif_low_stock | boolean | YES |  | true |
| notif_daily_report | boolean | YES |  | true |
| notif_email | boolean | YES |  | false |
| notif_new_customer | boolean | YES |  | false |
| notif_system_alerts | boolean | YES |  | true |
| theme | text | YES |  | 'light'::text |
| accent_color | text | YES |  | '#2563eb'::text |
| compact_mode | boolean | YES |  | false |
| delivery | jsonb | YES |  | '{"fee": 50, "policy": "Free pickup is available. Delivery will incur a fixed fee.", "enabled": false}'::jsonb |

Validation: `CHECK ((id = 1))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## status_types

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| status_type_id | integer | NO | PRIMARY KEY (status_type_id) | nextval('status_types_status_type_id_seq'::regclass) |
| status_name | character varying(50) | NO | UNIQUE (status_name) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |
| category | character varying(20) | NO |  | 'general'::character varying |

Validation: `CHECK (((category)::text = ANY ((ARRAY['order'::character varying, 'payment'::character varying, 'reservation'::character varying, 'service'::character varying, 'general'::character varying])::text[])))`.

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## student_profiles

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| profile_id | integer | NO | PRIMARY KEY (profile_id) | nextval('student_profiles_profile_id_seq'::regclass) |
| user_id | integer | NO | FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE; UNIQUE (user_id) |  |
| student_id_number | character varying(6) | NO | UNIQUE (student_id_number) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |
| course_id | integer | YES | FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE SET NULL |  |
| year_level_id | integer | YES | FOREIGN KEY (year_level_id) REFERENCES year_levels(year_level_id) |  |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## user_roles

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| user_role_id | integer | NO | PRIMARY KEY (user_role_id) | nextval('user_roles_user_role_id_seq'::regclass) |
| role_name | character varying(50) | NO | UNIQUE (role_name) |  |
| description | character varying(255) | YES |  | NULL::character varying |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## users

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| email | text | NO | UNIQUE (email) |  |
| status | text | YES |  | 'active'::text |
| password | text | YES |  |  |
| user_id | integer | NO | PRIMARY KEY (user_id) |  |
| created_at | timestamp with time zone | YES |  | timezone('utc'::text, now()) |
| contact_number | text | YES |  |  |
| address | text | YES |  |  |
| profile_image | text | YES |  |  |
| user_role_id | integer | YES | FOREIGN KEY (user_role_id) REFERENCES user_roles(user_role_id) |  |
| fname | character varying(50) | YES |  |  |
| mname | character varying(50) | YES |  |  |
| lname | character varying(50) | YES |  |  |
| ext | character varying(10) | YES |  |  |
| role_id | integer | YES |  |  |
| otp_request_status | character varying(50) | YES |  | NULL::character varying |
| otp_requested_at | timestamp with time zone | YES |  |  |
| email_verified | boolean | YES |  | false |
| username | character varying(50) | YES | UNIQUE (username) |  |
| deleted_at | timestamp with time zone | YES |  |  |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## year_levels

| Column | Type | Nullable | Key / relationship | Default |
|---|---|---|---|---|
| year_level_id | integer | NO | PRIMARY KEY (year_level_id) | nextval('year_levels_year_level_id_seq'::regclass) |
| level_name | character varying(50) | NO | UNIQUE (level_name) |  |
| created_at | timestamp without time zone | YES |  | CURRENT_TIMESTAMP |

RLS: **disabled**. See the defense guide for the unresolved access-control limitations.

## Views

- `active_announcements` (security invoker)
- `active_auxiliary_services` (security invoker)
- `active_orders` (default view security; review before production)
- `active_products` (default view security; review before production)
- `active_reservations` (default view security; review before production)
- `credits_full` (default view security; review before production)
- `cutoffs_summary` (default view security; review before production)
- `receipts_full` (default view security; review before production)

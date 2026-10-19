# Verified database changes

> Current state (2026-10-18): see [Database and localhost completion report](database-security-completion-report.md). The final schema has 28 tables with RLS enabled; older counts and remaining-work notes below describe the earlier audit stage.

Captured on 18 October 2026. 27 base tables, 8 views, 41 foreign keys, 22 check constraints.

Added 21 constraints and 39 indexes; removed 1 redundant constraint and 1 redundant index. All captured constraints are validated.

| Table | Added constraint | Definition |
|---|---|---|
| auxiliary_services | auxiliary_services_price_nonnegative | CHECK ((price >= (0)::numeric)) |
| credits | credits_amount_paid_nonnegative | CHECK ((amount_paid >= (0)::numeric)) |
| credits | credits_price_nonnegative | CHECK ((unit_price >= (0)::numeric)) |
| credits | credits_quantity_nonnegative | CHECK ((quantity >= (0)::numeric)) |
| credits | credits_total_nonnegative | CHECK ((total_amount >= (0)::numeric)) |
| cutoffs | cutoffs_date_range_valid | CHECK ((end_date >= start_date)) |
| inventory_log | inventory_log_performed_by_fkey | FOREIGN KEY (performed_by) REFERENCES users(user_id) ON DELETE SET NULL |
| orders | orders_shipping_nonnegative | CHECK ((shipping_fee >= (0)::numeric)) |
| orders | orders_total_nonnegative | CHECK ((total_amount >= (0)::numeric)) |
| orders_details | orders_details_price_nonnegative | CHECK ((unit_price >= (0)::numeric)) |
| orders_details | orders_details_quantity_positive | CHECK ((quantity > 0)) |
| orders_details | orders_details_subtotal_nonnegative | CHECK ((sub_total >= (0)::numeric)) |
| products | products_cost_nonnegative | CHECK ((cost_price >= (0)::numeric)) |
| products | products_price_nonnegative | CHECK ((price >= (0)::numeric)) |
| products | products_stock_nonnegative | CHECK ((stock_quantity >= 0)) |
| ratings | ratings_service_inquiry_id_fkey | FOREIGN KEY (service_inquiry_id) REFERENCES service_inquiries(id) ON DELETE SET NULL |
| receipts | receipts_amount_nonnegative | CHECK ((amount >= (0)::numeric)) |
| receipts | receipts_issued_by_id_fkey | FOREIGN KEY (issued_by_id) REFERENCES users(user_id) ON DELETE SET NULL |
| school_years | school_years_date_range_valid | CHECK ((end_date >= start_date)) |
| service_inquiries | service_inquiries_quantity_positive | CHECK ((quantity > 0)) |
| student_profiles | student_profiles_course_id_fkey | FOREIGN KEY (course_id) REFERENCES courses(course_id) ON DELETE SET NULL |

## Added indexes

- `CREATE INDEX idx_fk_announcements_announcement_type_id ON public.announcements USING btree (announcement_type_id)`
- `CREATE INDEX idx_fk_announcements_product_id ON public.announcements USING btree (product_id)`
- `CREATE INDEX idx_fk_announcements_service_id ON public.announcements USING btree (service_id)`
- `CREATE INDEX idx_fk_announcements_status_type_id ON public.announcements USING btree (status_type_id)`
- `CREATE INDEX idx_fk_auxiliary_services_service_category_id ON public.auxiliary_services USING btree (service_category_id)`
- `CREATE INDEX idx_fk_credits_order_id ON public.credits USING btree (order_id)`
- `CREATE INDEX idx_fk_credits_school_year_id ON public.credits USING btree (school_year_id)`
- `CREATE INDEX idx_fk_credits_user_id ON public.credits USING btree (user_id)`
- `CREATE INDEX idx_fk_cutoffs_school_year_id ON public.cutoffs USING btree (school_year_id)`
- `CREATE INDEX idx_fk_faculty_profiles_department_id ON public.faculty_profiles USING btree (department_id)`
- `CREATE INDEX idx_fk_inventory_log_order_id ON public.inventory_log USING btree (order_id)`
- `CREATE INDEX idx_fk_inventory_log_performed_by ON public.inventory_log USING btree (performed_by)`
- `CREATE INDEX idx_fk_inventory_log_product_id ON public.inventory_log USING btree (product_id)`
- `CREATE INDEX idx_fk_notifications_user_id ON public.notifications USING btree (user_id)`
- `CREATE INDEX idx_fk_orders_delivery_status_id ON public.orders USING btree (delivery_status_id)`
- `CREATE INDEX idx_fk_orders_payment_method_id ON public.orders USING btree (payment_method_id)`
- `CREATE INDEX idx_fk_orders_payment_status_type_id ON public.orders USING btree (payment_status_type_id)`
- `CREATE INDEX idx_fk_orders_status_type_id ON public.orders USING btree (status_type_id)`
- `CREATE INDEX idx_fk_orders_user_id ON public.orders USING btree (user_id)`
- `CREATE INDEX idx_fk_orders_details_order_id ON public.orders_details USING btree (order_id)`
- `CREATE INDEX idx_fk_orders_details_product_id ON public.orders_details USING btree (product_id)`
- `CREATE INDEX idx_fk_products_category_id ON public.products USING btree (category_id)`
- `CREATE INDEX idx_fk_ratings_service_inquiry_id ON public.ratings USING btree (service_inquiry_id)`
- `CREATE UNIQUE INDEX ratings_user_inquiry_unique ON public.ratings USING btree (user_id, service_inquiry_id) WHERE (service_inquiry_id IS NOT NULL)`
- `CREATE UNIQUE INDEX ratings_user_order_unique ON public.ratings USING btree (user_id, order_id) WHERE (order_id IS NOT NULL)`
- `CREATE INDEX idx_fk_receipts_issued_by_id ON public.receipts USING btree (issued_by_id)`
- `CREATE INDEX idx_fk_receipts_order_id ON public.receipts USING btree (order_id)`
- `CREATE INDEX idx_fk_reservations_order_id ON public.reservations USING btree (order_id)`
- `CREATE INDEX idx_fk_reservations_payment_method_id ON public.reservations USING btree (payment_method_id)`
- `CREATE INDEX idx_fk_reservations_payment_status_type_id ON public.reservations USING btree (payment_status_type_id)`
- `CREATE INDEX idx_fk_reservations_product_id ON public.reservations USING btree (product_id)`
- `CREATE INDEX idx_fk_reservations_status_type_id ON public.reservations USING btree (status_type_id)`
- `CREATE UNIQUE INDEX school_years_one_active ON public.school_years USING btree (is_active) WHERE (is_active IS TRUE)`
- `CREATE INDEX idx_fk_service_inquiries_service_id ON public.service_inquiries USING btree (service_id)`
- `CREATE INDEX idx_fk_service_inquiries_status_type_id ON public.service_inquiries USING btree (status_type_id)`
- `CREATE INDEX idx_fk_service_inquiries_user_id ON public.service_inquiries USING btree (user_id)`
- `CREATE INDEX idx_fk_student_profiles_course_id ON public.student_profiles USING btree (course_id)`
- `CREATE INDEX idx_fk_student_profiles_year_level_id ON public.student_profiles USING btree (year_level_id)`
- `CREATE INDEX idx_fk_users_user_role_id ON public.users USING btree (user_role_id)`

## Removed redundant objects

- `orders.fk_orders_user`: FOREIGN KEY (user_id) REFERENCES users(user_id)
- `idx_users_username`

Also installed the server-only `create_product_reservation` function. The original metadata export does not include routine definitions; its reviewed source is `src/app/align-db/atomic_reservation_migration.sql`. Sequence restarts and column comments are in the integrity migration.

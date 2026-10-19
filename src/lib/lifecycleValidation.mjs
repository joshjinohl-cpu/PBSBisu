export function reservationChanges(body) {
  if (!body || Array.isArray(body) || typeof body !== "object") throw new Error("Invalid request body.");
  const result = {};
  const statuses = { pending: 1, rejected: 3, approved: 6, cancelled: 9, claimed: 14 };
  const payments = { Pending: 1, Paid: 15 };
  if (body.status !== undefined) {
    const id = statuses[String(body.status).toLowerCase()];
    if (!Number.isInteger(id)) throw new Error("Invalid reservation status.");
    result.status_type_id = id;
  }
  if (body.payment_status !== undefined) {
    const id = payments[body.payment_status];
    if (!Number.isInteger(id)) throw new Error("Invalid payment status.");
    result.payment_status_type_id = id;
  }
  if (body.admin_schedule !== undefined) {
    if (typeof body.admin_schedule !== "string" && body.admin_schedule !== null) throw new Error("Invalid pickup schedule.");
    result.admin_schedule = body.admin_schedule;
  }
  if (Object.keys(body).some(key => !["status", "payment_status", "admin_schedule", "is_deleted", "deleted_at"].includes(key))) {
    throw new Error("Unsupported reservation field.");
  }
  if (body.is_deleted !== undefined && body.is_deleted !== false) throw new Error("Use DELETE to archive a reservation.");
  if (body.deleted_at !== undefined && body.deleted_at !== null) throw new Error("Invalid archive timestamp.");
  if (body.is_deleted === false && Object.keys(result).length) throw new Error("Restore before updating a reservation.");
  if (!Object.keys(result).length && body.is_deleted !== false) throw new Error("No reservation changes supplied.");
  return result;
}

export function schoolYearChanges(body, creating = false) {
  if (!body || Array.isArray(body) || typeof body !== "object") throw new Error("Invalid request body.");
  const result = {};
  for (const field of ["year_label", "start_date", "end_date", "is_active"]) {
    if (body[field] !== undefined) result[field] = body[field];
  }
  if ((creating || result.year_label !== undefined) &&
      (typeof result.year_label !== "string" || !result.year_label.trim())) throw new Error("School year label is required.");
  if (result.is_active !== undefined && typeof result.is_active !== "boolean") throw new Error("Active flag must be true or false.");
  for (const field of ["start_date", "end_date"]) {
    if ((creating || result[field] !== undefined) &&
        (typeof result[field] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(result[field]))) throw new Error("Start and end dates are required (YYYY-MM-DD).");
  }
  if (!Object.keys(result).length) throw new Error("No school year changes supplied.");
  return result;
}

export function lifecycleErrorStatus(error) {
  if (error.status) return error.status;
  if (error.code === "P0002") return 404;
  if (["22023", "23514", "23502", "23503", "23505"].includes(error.code)) return 409;
  if (["22P02", "22007", "22008"].includes(error.code) || error instanceof SyntaxError) return 400;
  return 500;
}

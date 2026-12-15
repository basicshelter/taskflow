export const formatDateInput = (dueDate: Date | null) => {
  return dueDate ? new Date(dueDate).toISOString().slice(0, 10) : "";
};

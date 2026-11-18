// How a newer document of the store changes an older one ("Liên kết văn
// bản cũ" in the admin form). See document-relations.ts for what each one
// does to the older document's validity.
export enum DocumentRelationType {
  // The newer document replaces the older one entirely ("Thay thế").
  REPLACES = 'replaces',
  // The newer document amends part of the older one ("Sửa đổi, bổ sung").
  AMENDS = 'amends',
}

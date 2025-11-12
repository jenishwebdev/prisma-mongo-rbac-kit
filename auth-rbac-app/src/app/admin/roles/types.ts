/**
 * Role-related types for the admin roles page
 */

export interface Role {
  id: string;
  name: string;
  description: string | null;
  hierarchy: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoleFormData {
  name: string;
  description: string;
  hierarchy: number;
}

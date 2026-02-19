import {
    User,
    CreateUserData,
    UpdateUserData,
    UserRepository,
} from "../../../types/database";
import { SupabaseConnection } from "../../providers/supabase";

export class SupabaseUserRepository implements UserRepository {
    constructor(private connection: SupabaseConnection) { }

    private mapDatabaseRowToUser(row: any): User {
        // Determine role: use row.role if present (admin_users), otherwise default to 'employee' (employees table)
        const role = row.role || "employee";

        const result: User = {
            id: row.id,
            email: row.email,
            password: row.password || row.password_hash,
            name: row.name,
            role: role,
            employeeId: row.employee_id || row.id, // Fallback for employees table which might use id as employeeId or have none
            department: row.department,
            designation: row.designation,
            isActive: row.is_active,
            createdAt: new Date(row.created_at),
            updatedAt: new Date(row.updated_at),
        };

        if (row.last_login) {
            result.lastLogin = new Date(row.last_login);
        }

        return result;
    }

    async create(data: CreateUserData): Promise<User> {
        const client = this.connection.getClient();
        // Determine table based on role
        const table = ["admin", "super_admin", "medical_officer"].includes(data.role)
            ? "admin_users"
            : "employees";

        const insertData: any = {
            email: data.email,
            password: data.password, // For employees table, check if it expects 'password' or 'password_hash' column. Schema says 'password_hash'.
            name: data.name,
            is_active: data.isActive ?? true,
        };

        if (table === "admin_users") {
            insertData.role = data.role;
            insertData.employee_id = data.employeeId;
            insertData.department = data.department;
            insertData.designation = data.designation;
        } else {
            // employees table specific fields
            // based on schema: [ 'id', 'user_id', 'password_hash', 'name', 'cghs_card_number', 'card_type', 'card_validity', 'cghs_dispensary', 'is_active', ... ]
            insertData.password_hash = data.password;
            // Remove 'password' key if it was just for admin_users
            delete insertData.password;

            // Map other fields if available in data and table
            // For now, we only have basic user data here. 
            // If data has extra fields, we might need to handle them.
        }

        const { data: result, error } = await client
            .from(table)
            .insert(insertData)
            .select()
            .single();

        if (error) throw error;

        return this.mapDatabaseRowToUser(result);
    }

    async findById(id: string): Promise<User | null> {
        const client = this.connection.getClient();

        // Try admin_users first
        let { data, error } = await client
            .from("admin_users")
            .select("*")
            .eq("id", id)
            .single();

        if (!error && data) {
            return this.mapDatabaseRowToUser(data);
        }

        // Try employees if not found
        // Ignore error from first query if it's "not found"

        ({ data, error } = await client
            .from("employees")
            .select("*")
            .eq("id", id)
            .single());

        if (error) {
            if (error.code === "PGRST116") return null; // No rows found
            throw error;
        }

        return this.mapDatabaseRowToUser(data);
    }

    async findByEmail(email: string): Promise<User | null> {
        const client = this.connection.getClient();

        // Try admin_users first
        let { data, error } = await client
            .from("admin_users")
            .select("*")
            .eq("email", email)
            .single();

        if (!error && data) {
            return this.mapDatabaseRowToUser(data);
        }

        // Try employees
        ({ data, error } = await client
            .from("employees")
            .select("*")
            .eq("email", email)
            .single());

        if (error) {
            if (error.code === "PGRST116") return null; // No rows found
            throw error;
        }

        return this.mapDatabaseRowToUser(data);
    }

    async findByEmployeeId(employeeId: string): Promise<User | null> {
        const client = this.connection.getClient();

        // Try admin_users
        let { data, error } = await client
            .from("admin_users")
            .select("*")
            .eq("employee_id", employeeId)
            .single();

        if (!error && data) {
            return this.mapDatabaseRowToUser(data);
        }

        // Employees table doesn't have 'employee_id' column in the schema we saw?
        // Schema: [ 'id', 'user_id', 'password_hash', 'name', 'cghs_card_number', 'card_type', 'card_validity', 'cghs_dispensary', 'is_active', ... ]
        // Maybe it uses 'id' or we can't search by employeeId easily.
        // Returning null for now for employees table search by employeeId
        return null;
    }

    async findByRole(role: User["role"]): Promise<User[]> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        // If role is 'employee', search 'employees' table
        // DB schema for employees table doesn't have 'role' column, so we assume all in 'employees' are 'employee' role?
        // Or if we added 'role' column? No we didn't.

        let data: any[] | null = [];
        let error: any;

        if (role === 'employee') {
            ({ data, error } = await client
                .from("employees" as string)
                .select("*")
                .order("created_at", { ascending: false }));
        } else {
            ({ data, error } = await client
                .from("admin_users")
                .select("*")
                .eq("role", role)
                .order("created_at", { ascending: false }));
        }

        if (error) throw error;

        return (data || []).map(this.mapDatabaseRowToUser.bind(this));
    }

    async findAll(filters?: Partial<User>): Promise<User[]> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        // This is tricky as we have two tables.
        // For simplicity, if role filter is present, use findByRole logic.
        // If no role filter, maybe fetch from both? This method is mainly used by Admin to list users.

        if (filters?.role) {
            return this.findByRole(filters.role);
        }

        // Fetch from admin_users
        let query = client
            .from("admin_users")
            .select("*")
            .order("created_at", { ascending: false });

        // Apply filters to admin_users
        if (filters?.isActive !== undefined) query = query.eq("is_active", filters.isActive);
        if (filters?.department) query = query.eq("department", filters.department);

        const { data: adminData, error: adminError } = await query;
        if (adminError) throw adminError;

        // Fetch from employees
        let empQuery = client
            .from("employees")
            .select("*")
            .order("created_at", { ascending: false });

        if (filters?.isActive !== undefined) empQuery = empQuery.eq("is_active", filters.isActive);
        // employees table doesn't have department in schema [id, user_id, password_hash, name, cghs_card_number, ...]

        const { data: empData, error: empError } = await empQuery;
        if (empError) throw empError;

        const allUsers = [...(adminData || []), ...(empData || [])];
        // Sort combining both?
        return allUsers.map(this.mapDatabaseRowToUser.bind(this));
    }

    async update(id: string, data: Partial<UpdateUserData>): Promise<User | null> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        const updateData: any = {};

        // Map fields to snake_case for database
        if (data.password !== undefined) {
            // Check which key to use? admin_users uses 'password', employees uses 'password_hash'
            // We'll need to know which table first.
            // Strategy: Try updating admin_users first.
        }
        if (data.name !== undefined) updateData.name = data.name;
        if (data.isActive !== undefined) updateData.is_active = data.isActive;
        // ... (role, employeeId, department etc only in admin_users or handle conditionally)

        // Try admin_users
        const adminUpdateData = { ...updateData };
        if (data.password !== undefined) adminUpdateData.password = data.password;
        if (data.role !== undefined) adminUpdateData.role = data.role;
        if (data.employeeId !== undefined) adminUpdateData.employee_id = data.employeeId;
        if (data.department !== undefined) adminUpdateData.department = data.department;
        if (data.designation !== undefined) adminUpdateData.designation = data.designation;

        const { data: adminResult, error: adminError } = await client
            .from("admin_users")
            .update(adminUpdateData)
            .eq("id", id)
            .select()
            .single();

        if (!adminError && adminResult) {
            return this.mapDatabaseRowToUser(adminResult);
        }

        // Try employees
        const empUpdateData = { ...updateData };
        if (data.password !== undefined) empUpdateData.password_hash = data.password;
        // employees table doesn't have role, employee_id(maybe?), department, designation etc in the schema we saw.
        // So we ignore them for employees table update or log warning?

        const { data: empResult, error: empError } = await client
            .from("employees")
            .update(empUpdateData)
            .eq("id", id)
            .select()
            .single();

        if (empError) {
            if (empError.code === "PGRST116" && adminError?.code === "PGRST116") return null; // Not found in either
            throw empError;
        }

        return this.mapDatabaseRowToUser(empResult);
    }

    async updateLastLogin(id: string): Promise<void> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        // Try admin_users
        const { data: adminData } = await client
            .from("admin_users")
            .update({ last_login: new Date().toISOString() })
            .eq("id", id)
            .select();

        if (adminData && adminData.length > 0) return;

        // Try employees
        const { error } = await client
            .from("employees")
            .update({ last_login: new Date().toISOString() })
            .eq("id", id); // employees table has 'last_login' column as per schema

        if (error) throw error;
    }

    async deactivateUser(id: string): Promise<boolean> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        // Try admin_users
        const { data } = await client
            .from("admin_users")
            .update({ is_active: false })
            .eq("id", id)
            .select();

        if (data && data.length > 0) return true;

        // Try employees
        const { error } = await client
            .from("employees")
            .update({ is_active: false })
            .eq("id", id);

        if (error) throw error;
        return true;
    }

    async delete(id: string): Promise<boolean> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        // Try admin_users
        const { data } = await client
            .from("admin_users")
            .delete()
            .eq("id", id)
            .select();

        if (data && data.length > 0) return true;

        // Try employees
        const { error } = await client
            .from("employees")
            .delete()
            .eq("id", id);

        if (error) throw error;
        return true;
    }

    async count(filters?: Partial<User>): Promise<number> {
        const client = this.connection.getClient();
        if (!client) throw new Error("Supabase client not initialized");

        // Count both tables?
        // admin_users
        let query = client.from("admin_users").select("id", { count: "exact", head: true });
        if (filters?.role) query = query.eq("role", filters.role);
        if (filters?.isActive !== undefined) query = query.eq("is_active", filters.isActive);

        const { count: adminCount, error: adminError } = await query;
        if (adminError) throw adminError;

        // employees
        let empQuery = client.from("employees").select("id", { count: "exact", head: true });
        if (filters?.isActive !== undefined) empQuery = empQuery.eq("is_active", filters.isActive);
        // employees filter by role defaults to include all (as we assume they are 'employee')

        const { count: empCount, error: empError } = await empQuery;
        if (empError) throw empError;

        return (adminCount || 0) + (empCount || 0);
    }
    async findByEmailOrUserId(identifier: string): Promise<User | null> {
        const client = this.connection.getClient();

        // 1. Try admin_users (Email only)
        let { data: adminData } = await client
            .from("admin_users")
            .select("*")
            .eq("email", identifier)
            .single();

        if (adminData) {
            return this.mapDatabaseRowToUser(adminData);
        }

        // 2. Try employees (Email OR User_ID)
        const { data: empData, error } = await client
            .from("employees")
            .select("*")
            .or(`email.eq.${identifier},user_id.eq.${identifier}`)
            .single();

        if (error) {
            if (error.code === "PGRST116") return null;
            throw error;
        }
        return this.mapDatabaseRowToUser(empData);
    }
}

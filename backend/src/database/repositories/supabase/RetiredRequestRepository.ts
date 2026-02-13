
import { SupabaseClient } from "@supabase/supabase-js";
import {
    RetiredRequestRepository,
    RetiredRegistrationRequest,
    CreateRetiredRequestData,
    UpdateRetiredRequestData,
} from "../../../types/retired";
import { DatabaseConnection } from "../../../types/database";
import { logger } from "../../../utils/logger";

export class SupabaseRetiredRequestRepository
    implements RetiredRequestRepository {
    private client: SupabaseClient;

    constructor(private connection: DatabaseConnection) {
        // cast to any to access getClient/getServiceClient that are specific to SupabaseConnection
        this.client = (connection as any).getClient();
    }

    async create(
        data: CreateRetiredRequestData
    ): Promise<RetiredRegistrationRequest> {
        const { data: created, error } = await this.client
            .from("retired_registration_requests")
            .insert({
                email: data.email,
                name: data.name,
                jnu_health_id: data.jnuHealthId,
                dob: data.dob,
                status: "pending",
                created_at: new Date(),
            })
            .select()
            .single();

        if (error) {
            logger.error("Error creating retired request:", error);
            throw error;
        }

        return this.mapToDomain(created);
    }

    async findById(id: string): Promise<RetiredRegistrationRequest | null> {
        const { data, error } = await this.client
            .from("retired_registration_requests")
            .select("*")
            .eq("id", id)
            .single();

        if (error) {
            if (error.code === "PGRST116") return null; // Not found
            logger.error("Error finding retired request by ID:", error);
            throw error;
        }

        return this.mapToDomain(data);
    }

    async findAll(
        filters?: Partial<RetiredRegistrationRequest>
    ): Promise<RetiredRegistrationRequest[]> {
        let query = this.client.from("retired_registration_requests").select("*");

        if (filters) {
            if (filters.status) query = query.eq("status", filters.status);
            if (filters.email) query = query.eq("email", filters.email);
            // Add other filters as needed
        }

        // Default sort by created_at desc
        query = query.order("created_at", { ascending: false });

        const { data, error } = await query;

        if (error) {
            logger.error("Error finding retired requests:", error);
            throw error;
        }

        return data.map(this.mapToDomain);
    }

    async update(
        id: string,
        data: Partial<UpdateRetiredRequestData>
    ): Promise<RetiredRegistrationRequest | null> {
        const updateData: any = {};

        if (data.status) updateData.status = data.status;
        if (data.verifiedBy) updateData.verified_by = data.verifiedBy;
        if (data.verifiedAt) updateData.verified_at = data.verifiedAt;

        // Always update updated_at if available in schema (it is not in the provided schema for requests, but good practice if added)
        // Schema: [id, email, name, jnu_health_id, dob, status, verified_by, verified_at, created_at]
        // No updated_at in schema provided by user.

        const { data: updated, error } = await this.client
            .from("retired_registration_requests")
            .update(updateData)
            .eq("id", id)
            .select()
            .single();

        if (error) {
            logger.error("Error updating retired request:", error);
            throw error;
        }

        return this.mapToDomain(updated);
    }

    async delete(id: string): Promise<boolean> {
        const { error } = await this.client
            .from("retired_registration_requests")
            .delete()
            .eq("id", id);

        if (error) {
            logger.error("Error deleting retired request:", error);
            return false;
        }

        return true;
    }

    async count(filters?: Partial<RetiredRegistrationRequest>): Promise<number> {
        let query = this.client
            .from("retired_registration_requests")
            .select("*", { count: "exact", head: true });

        if (filters) {
            if (filters.status) query = query.eq("status", filters.status);
        }

        const { count, error } = await query;

        if (error) {
            logger.error("Error counting retired requests:", error);
            throw error;
        }

        return count || 0;
    }

    async findByEmail(email: string): Promise<RetiredRegistrationRequest | null> {
        const { data, error } = await this.client
            .from("retired_registration_requests")
            .select("*")
            .eq("email", email)
            .single();

        if (error) {
            if (error.code === "PGRST116") return null;
            throw error;
        }

        return this.mapToDomain(data);
    }

    async findByStatus(
        status: RetiredRegistrationRequest["status"]
    ): Promise<RetiredRegistrationRequest[]> {
        return this.findAll({ status });
    }

    private mapToDomain(data: any): RetiredRegistrationRequest {
        const req: RetiredRegistrationRequest = {
            id: data.id,
            email: data.email,
            name: data.name,
            jnuHealthId: data.jnu_health_id,
            dob: new Date(data.dob),
            status: data.status,
            verifiedBy: data.verified_by,
            createdAt: new Date(data.created_at),
            updatedAt: new Date(data.created_at), // Fallback if updated_at not in table
        };

        if (data.verified_at) {
            req.verifiedAt = new Date(data.verified_at);
        }

        return req;
    }
}

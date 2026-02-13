
export interface RetiredRegistrationRequest {
    id: string;
    email: string;
    name: string;
    jnuHealthId: string;
    dob: Date;
    status: 'pending' | 'approved' | 'rejected';
    verifiedBy?: string;
    verifiedAt?: Date;
    createdAt: Date;
    updatedAt: Date; // Admin might reject, then maybe we want to keep track? unique requirements didn't specify, but good practice.
}

export interface CreateRetiredRequestData {
    email: string;
    name: string;
    jnuHealthId: string;
    dob: Date;
}

export interface UpdateRetiredRequestData {
    status?: 'pending' | 'approved' | 'rejected';
    verifiedBy?: string;
    verifiedAt?: Date;
}

// Ensure this matches the pattern in database.ts
import { DatabaseRepository } from './database';

export interface RetiredRequestRepository extends DatabaseRepository<RetiredRegistrationRequest, CreateRetiredRequestData, UpdateRetiredRequestData> {
    findByEmail(email: string): Promise<RetiredRegistrationRequest | null>;
    findByStatus(status: RetiredRegistrationRequest['status']): Promise<RetiredRegistrationRequest[]>;
}

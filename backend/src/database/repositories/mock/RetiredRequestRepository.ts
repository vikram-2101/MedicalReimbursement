
import {
    RetiredRequestRepository,
    RetiredRegistrationRequest,
    CreateRetiredRequestData,
    UpdateRetiredRequestData,
} from "../../../types/retired";
import { logger } from "../../../utils/logger";

export class MockRetiredRequestRepository implements RetiredRequestRepository {
    private static requests: Map<string, RetiredRegistrationRequest> = new Map();

    async create(
        data: CreateRetiredRequestData
    ): Promise<RetiredRegistrationRequest> {
        const mockRequest: RetiredRegistrationRequest = {
            id: `req-${Date.now()}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            status: "pending",
            ...data,
        };

        MockRetiredRequestRepository.requests.set(mockRequest.id, mockRequest);
        logger.debug("Mock retired request created:", mockRequest.id);
        return mockRequest;
    }

    async findById(id: string): Promise<RetiredRegistrationRequest | null> {
        return MockRetiredRequestRepository.requests.get(id) || null;
    }

    async findAll(
        filters?: Partial<RetiredRegistrationRequest>
    ): Promise<RetiredRegistrationRequest[]> {
        let requests = Array.from(MockRetiredRequestRepository.requests.values());
        
        if (filters) {
            requests = requests.filter(req => {
                let match = true;
                for (const key in filters) {
                    if (req[key as keyof RetiredRegistrationRequest] !== filters[key as keyof RetiredRegistrationRequest]) {
                        match = false;
                        break;
                    }
                }
                return match;
            });
        }
        
        return requests;
    }

    async update(
        id: string,
        data: Partial<UpdateRetiredRequestData>
    ): Promise<RetiredRegistrationRequest | null> {
        const request = MockRetiredRequestRepository.requests.get(id);
        if (!request) return null;

        const updatedRequest = { ...request, ...data, updatedAt: new Date() };
        MockRetiredRequestRepository.requests.set(id, updatedRequest);
        return updatedRequest;
    }

    async delete(id: string): Promise<boolean> {
        return MockRetiredRequestRepository.requests.delete(id);
    }

    async count(filters?: Partial<RetiredRegistrationRequest>): Promise<number> {
        return (await this.findAll(filters)).length;
    }

    async findByEmail(email: string): Promise<RetiredRegistrationRequest | null> {
        const requests = Array.from(MockRetiredRequestRepository.requests.values());
        return requests.find((req) => req.email === email) || null;
    }

    async findByStatus(
        status: RetiredRegistrationRequest["status"]
    ): Promise<RetiredRegistrationRequest[]> {
        return this.findAll({ status });
    }
}

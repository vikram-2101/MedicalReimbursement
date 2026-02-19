// API service for medical reimbursement applications
import { apiService } from "./api";
import type { FormData } from "../types/form";

export interface ApplicationSubmissionResponse {
    applicationId: string;
    applicationNumber: string;
    status: string;
    submittedAt: string;
}

export interface ExpenseItem {
    id: string;
    applicationId: string;
    billNumber: string;
    billDate: string;
    description: string;
    amountClaimed: number;
    amountPassed: number;
}

export interface ApplicationDocument {
    id: string;
    fileName: string;
    documentType: string;
    filePath: string;
}

export interface ApplicationBackendData { // Renamed from ApplicationDetails to avoid confusion, or keep it but change structure
    // This interface reflects what is in the "application" key of the response
    id: string;
    applicationNumber: string;
    status: "pending" | "under_review" | "approved" | "rejected" | "completed" | "needs_clarification";
    submittedAt: string;
    updatedAt: string;
    employeeName: string;
    employeeId: string;
    designation: string;
    department: string;
    cghsCardNumber: string;
    cghsDispensary: string;
    cardValidity: string;
    wardEntitlement: string;
    patientName: string;
    patientCghsCard: string;
    relationshipWithEmployee: string;
    hospitalName: string;
    hospitalAddress: string;
    treatmentType: "opd" | "inpatient" | "emergency";
    clothesProvided: boolean;
    priorPermission: boolean;
    permissionDetails?: string;
    emergencyTreatment: boolean;
    emergencyDetails?: string;
    healthInsurance: boolean;
    insuranceAmount?: string; // Number in DB but string in Form? DB says number usually. Let's assume number or string and handle.
    totalAmountClaimed: number;
    totalAmountPassed: number;
    bankName: string;
    branchAddress: string;
    accountNumber: string;
    ifscCode: string;
    enclosuresCount: number;
    photocopyCGHSCard: boolean;
    photocopiesOriginalPrescriptions: boolean;
    originalBills: boolean;
    signature: string;
    declarationPlace: string;
    declarationDate: string;
    facultyEmployeeId: string;
    mobileNumber: string;
    email: string;
    reviewComments?: string;
}

export type ApplicationDetails = ApplicationBackendData;
export type Application = ApplicationBackendData;

export interface ApplicationFullDetails {
    application: ApplicationBackendData;
    expenses: ExpenseItem[];
    documents: ApplicationDocument[];
}


class ApplicationService {
    /**
     * Transform frontend FormData to backend format
     */
    private transformToBackendData(formData: FormData) {
        return {
            // Employee details
            employeeName: formData.employee.facultyEmployeeName,
            employeeId: formData.declaration.facultyEmployeeId,
            designation: formData.employee.designation,
            department: formData.employee.schoolCentreDepartment,
            cghsCardNumber: formData.employee.cghsCardNumber,
            cghsDispensary: formData.employee.cghsDispensary,
            cardValidity: formData.employee.cardValidity,
            wardEntitlement: formData.employee.wardEntitlement,

            // Patient details
            patientName: formData.patient.patientName,
            patientCghsCard: formData.patient.cghsCardNumber,
            relationshipWithEmployee: formData.patient.relationshipWithEmployee,

            // Treatment details
            hospitalName: formData.treatment.hospitalName,
            hospitalAddress: formData.treatment.hospitalAddress,
            treatmentType: formData.treatment.treatmentType,
            clothesProvided: formData.treatment.clothesProvided,
            priorPermission: formData.treatment.priorPermission,
            permissionDetails: formData.treatment.permissionDetails,
            emergencyTreatment: formData.treatment.emergencyTreatment,
            emergencyDetails: formData.treatment.emergencyDetails,
            healthInsurance: formData.treatment.healthInsurance,
            insuranceAmount: formData.treatment.insuranceAmount
                ? parseFloat(formData.treatment.insuranceAmount.toString())
                : undefined,

            // Financial details - calculated from expenses
            totalAmountClaimed: formData.expenses.reduce(
                (sum, expense) => sum + expense.amountClaimed,
                0
            ),
            totalAmountPassed: formData.expenses.reduce(
                (sum, expense) => sum + expense.amountPassed,
                0
            ),

            // Bank details
            bankName: formData.bankDetails.bankName,
            branchAddress: formData.bankDetails.branchAddress,
            accountNumber: formData.bankDetails.accountNumber,
            ifscCode: formData.bankDetails.ifscCode,

            // Documents
            enclosuresCount: formData.documents.enclosures,
            photocopyCGHSCard: formData.documents.photocopyCGHSCard,
            photocopiesOriginalPrescriptions:
                formData.documents.photocopiesOriginalPrescriptions,
            originalBills: formData.documents.originalBills,

            // Declaration
            signature: formData.declaration.signature,
            declarationPlace: formData.declaration.place,
            declarationDate: formData.declaration.date,
            facultyEmployeeId: formData.declaration.facultyEmployeeId,
            mobileNumber: formData.declaration.mobileNumber,
            email: formData.declaration.email,

            // Expenses
            expenses: formData.expenses,
        };
    }

    /**
     * Submit a new medical reimbursement application
     */
    async submitApplication(
        formData: FormData
    ): Promise<ApplicationSubmissionResponse> {
        const applicationData = this.transformToBackendData(formData);

        const response = await apiService.post<ApplicationSubmissionResponse>(
            "/applications",
            applicationData
        );

        if (!response.success || !response.data) {
            throw new Error(response.message || "Failed to submit application");
        }

        // Upload documents if present
        if (
            formData.documents.uploadedFiles &&
            formData.documents.uploadedFiles.length > 0
        ) {
            try {
                await this.uploadDocuments(
                    response.data.applicationId,
                    formData.documents.uploadedFiles
                );
            } catch (fileError) {
                console.error("Failed to upload documents:", fileError);
                // We don't throw here to avoid failing the whole submission if just files fail
                // But we should probably warn the user. For now, the application is created.
            }
        }

        return response.data;
    }

    /**
     * Update an existing medical reimbursement application
     */
    async updateApplication(
        id: string,
        formData: FormData
    ): Promise<ApplicationSubmissionResponse> {
        const applicationData = this.transformToBackendData(formData);

        const response = await apiService.put<ApplicationSubmissionResponse>(
            `/applications/${id}`,
            applicationData
        );

        if (!response.success || !response.data) {
            throw new Error(response.message || "Failed to update application");
        }

        // Upload new documents if present
        if (
            formData.documents.uploadedFiles &&
            formData.documents.uploadedFiles.length > 0
        ) {
            try {
                await this.uploadDocuments(
                    id, // Use the ID passed to the function
                    formData.documents.uploadedFiles
                );
            } catch (fileError) {
                console.error("Failed to upload documents:", fileError);
            }
        }

        return response.data;
    }

    /**
     * Get all applications for the current user
     */
    async getMyApplications(): Promise<Application[]> {
        const response = await apiService.get<Application[]>("/applications");

        if (!response.success || !response.data) {
            throw new Error(response.message || "Failed to fetch applications");
        }

        return response.data;
    }

    /**
     * Get application details by ID
     */
    async getApplication(id: string): Promise<ApplicationFullDetails> {
        const response = await apiService.get<ApplicationFullDetails>(
            `/applications/${id}`
        );

        if (!response.success || !response.data) {
            throw new Error(
                response.message || "Failed to fetch application details"
            );
        }

        return response.data;
    }

    /**
     * Get application by application number (public endpoint - no auth required)
     */
    async getApplicationByNumber(
        applicationNumber: string
    ): Promise<ApplicationDetails> {
        const response = await apiService.getPublic<ApplicationDetails>(
            "/applications/public/status",
            {
                applicationNumber,
            }
        );

        if (!response.success || !response.data) {
            throw new Error(response.message || "Application not found");
        }

        return response.data;
    }

    /**
     * Check application status (public endpoint - no auth required)
     */
    async checkStatus(
        applicationNumber: string
    ): Promise<{ status: string; message?: string }> {
        try {
            const application = await this.getApplicationByNumber(
                applicationNumber
            );
            return {
                status: application.status,
                message: application.reviewComments,
            };
        } catch (error) {
            throw new Error("Application not found or access denied");
        }
    }

    /**
     * Upload documents for an application
     */
    async uploadDocuments(
        applicationId: string,
        files: File[]
    ): Promise<{ uploadedFiles: string[] }> {
        const formData = new FormData();

        formData.append("applicationId", applicationId);
        files.forEach((file) => {
            formData.append(`documents`, file);
        });

        const response = await apiService.uploadFile<{
            uploadedFiles: string[];
        }>("/files/upload", formData);

        if (!response.success || !response.data) {
            throw new Error(response.message || "Failed to upload documents");
        }

        return response.data;
    }

    /**
     * Delete an application (if allowed)
     */
    async deleteApplication(id: string): Promise<void> {
        const response = await apiService.delete(`/applications/${id}`);

        if (!response.success) {
            throw new Error(response.message || "Failed to delete application");
        }
    }
}

// Create and export singleton instance
export const applicationService = new ApplicationService();

// Export class for testing or custom instances
export { ApplicationService };

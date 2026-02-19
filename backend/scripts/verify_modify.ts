
import { faker } from "@faker-js/faker";

const API_URL = "http://localhost:3005/api";

async function login(email, password) {
    const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
    });
    const data = await response.json();
    if (!data.success) throw new Error(`Login failed for ${email}: ${data.message}`);
    return data.data.token;
}

async function createApplication(token) {
    const appData = {
        employee: {
            facultyEmployeeName: "Employee One",
            designation: "Professor",
            schoolCentreDepartment: "SCIS",
            cghsCardNumber: "12345",
            cghsDispensary: "Munirka",
            cardValidity: "2030-01-01",
            wardEntitlement: "Private",
        },
        patient: {
            patientName: "Self",
            cghsCardNumber: "12345",
            relationshipWithEmployee: "Self",
        },
        treatment: {
            hospitalName: "AIIMS",
            hospitalAddress: "Delhi",
            treatmentType: "opd",
            clothesProvided: false,
            priorPermission: false,
            emergencyTreatment: false,
            healthInsurance: false,
        },
        expenses: [
            {
                billNumber: "B001",
                billDate: "2023-10-01",
                description: "Consultation",
                amountClaimed: 500,
            }
        ],
        bankDetails: {
            bankName: "SBI",
            branchAddress: "JNU",
            accountNumber: "1111111111",
            ifscCode: "SBIN0001",
        },
        documents: {
            enclosures: 1,
            photocopyCGHSCard: true,
            photocopiesOriginalPrescriptions: true,
            originalBills: true,
            uploadedFiles: [],
        },
        declaration: {
            agreed: true,
            signature: "Emp One",
            date: "2023-10-02",
            place: "Delhi",
            facultyEmployeeId: "EMP001",
            mobileNumber: "9999999999",
            email: "emp1@jnu.ac.in",
        },
    };

    const response = await fetch(`${API_URL}/applications`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(appData),
    });
    const data = await response.json();
    if (!data.success) throw new Error(`Create application failed: ${data.message}`);
    return data.data.applicationId;
}

async function updateStatus(token, id, status, comments) {
    const response = await fetch(`${API_URL}/applications/${id}/status`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status, comments }),
    });
    const data = await response.json();
    if (!data.success) throw new Error(`Update status failed: ${data.message}`);
    return data;
}

async function updateApplication(token, id, newData) {
    const response = await fetch(`${API_URL}/applications/${id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newData),
    });
    const data = await response.json();
    if (!data.success) throw new Error(`Update application failed: ${data.message}`);
    return data;
}

async function getApplication(token, id) {
    const response = await fetch(`${API_URL}/applications/${id}`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`,
        },
    });
    const data = await response.json();
    if (!data.success) throw new Error(`Get application failed: ${data.message}`);
    return data.data;
}

async function run() {
    try {
        console.log("1. Logging in as Admin...");
        const adminToken = await login("admin@jnu.ac.in", "admin123");

        console.log("2. Logging in as Employee...");
        const empToken = await login("emp1@jnu.ac.in", "emp123");

        console.log("3. Creating Application...");
        const appId = await createApplication(empToken);
        console.log(`   Application Created: ${appId}`);

        console.log("4. Admin requests clarification...");
        await updateStatus(adminToken, appId, "needs_clarification", "Please update amount");
        console.log("   Status updated to needs_clarification");

        console.log("5. Employee updates application...");
        const newData = {
            // Updated amount
            expenses: [
                {
                    billNumber: "B001",
                    billDate: "2023-10-01",
                    description: "Consultation Updated",
                    amountClaimed: 1000, // Changed from 500
                }
            ],
            // Keep other required fields (simplified for update)
            employee: {
                facultyEmployeeName: "Employee One",
                designation: "Professor",
                schoolCentreDepartment: "SCIS",
                cghsCardNumber: "12345",
                cghsDispensary: "Munirka",
                cardValidity: "2030-01-01",
                wardEntitlement: "Private",
            },
            patient: {
                patientName: "Self",
                cghsCardNumber: "12345",
                relationshipWithEmployee: "Self",
            },
            treatment: {
                hospitalName: "AIIMS",
                hospitalAddress: "Delhi",
                treatmentType: "opd",
                clothesProvided: false,
                priorPermission: false,
                emergencyTreatment: false,
                healthInsurance: false,
            },
            bankDetails: {
                bankName: "SBI",
                branchAddress: "JNU",
                accountNumber: "1111111111",
                ifscCode: "SBIN0001",
            },
            documents: {
                enclosures: 1,
                photocopyCGHSCard: true,
                photocopiesOriginalPrescriptions: true,
                originalBills: true,
                uploadedFiles: [],
            },
            declaration: {
                agreed: true,
                signature: "Emp One",
                date: "2023-10-02",
                place: "Delhi",
                facultyEmployeeId: "EMP001",
                mobileNumber: "9999999999",
                email: "emp1@jnu.ac.in",
            },
            totalAmountClaimed: 1000,
        };
        await updateApplication(empToken, appId, newData);
        console.log("   Application updated");

        console.log("6. Verifying status and data...");
        const verifyData = await getApplication(empToken, appId);

        console.log(`   Current Status: ${verifyData.application.status}`);
        const expense = verifyData.expenses[0];
        console.log(`   Expense Amount: ${expense.amountClaimed}`);
        console.log(`   Expense Desc: ${expense.description}`);

        if (verifyData.application.status !== "under_review") {
            throw new Error(`Status was not reset to under_review! Got: ${verifyData.application.status}`);
        }
        if (expense.amountClaimed !== 1000) {
            throw new Error("Amount was not updated!");
        }

        console.log("SUCCESS: Application Modification Flow Verified!");

    } catch (error) {
        console.error("FAILED:", error);
        process.exit(1);
    }
}

run();

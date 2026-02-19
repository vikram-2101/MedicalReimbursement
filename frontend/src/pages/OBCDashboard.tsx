
import { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import {
    FileText,
    Filter,
    Eye,
    ArrowLeft,
    ClipboardCheck,
    Download,
    AlertCircle,
} from "lucide-react";
import { adminService } from "../services/admin";
import { apiService } from "../services/api";
import type { AdminApplication } from "../services/admin";
import ComprehensiveReviewModal from "../components/review/ComprehensiveReviewModal";

const OBCDashboard = () => {
    const { user, loading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [claims, setClaims] = useState<AdminApplication[]>([]);
    const [selectedClaim, setSelectedClaim] = useState<any>(null);
    const [viewingDoc, setViewingDoc] = useState<string | null>(null);
    const [filterStatus, setFilterStatus] = useState("all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [reviewingClaim, setReviewingClaim] = useState<any>(null);

    useEffect(() => {
        // Wait for auth to load
        if (authLoading) return;

        if (!user || (user.role !== "obc" && user.role !== "admin")) {
            navigate("/admin/login");
            return;
        }

        fetchApplications();
    }, [user, navigate, authLoading, filterStatus]);

    const fetchApplications = async () => {
        try {
            setLoading(true);
            setError(null);
            const response = await adminService.getAllApplications({
                status: filterStatus === "all" ? undefined : filterStatus,
                sortBy: "submittedAt",
                sortOrder: "desc",
            });
            setClaims(response.applications);
        } catch (error: any) {
            setError(error.message || "Failed to fetch applications");
            console.error("Error fetching applications:", error);
        } finally {
            setLoading(false);
        }
    };

    const getStatusBadge = (status: string) => {
        const badges = {
            pending: "bg-yellow-100 text-yellow-800",
            under_review: "bg-blue-100 text-blue-800",
            approved: "bg-green-100 text-green-800",
            rejected: "bg-red-100 text-red-800",
            completed: "bg-green-100 text-green-800",
        };
        return (
            badges[status as keyof typeof badges] || "bg-gray-100 text-gray-800"
        );
    };
    console.log(claims);
    const handleViewClaim = async (claim: any) => {
        setLoading(true);
        try {
            const response = await apiService.getApplicationById(claim.id);
            if (response.success && response.data) {
                const { application, expenses } = response.data;

                setSelectedClaim({
                    ...application,
                    id: application.id,
                    submissionDate: new Date(application.submittedAt).toLocaleDateString("en-IN"),
                    employee: {
                        name: application.employeeName,
                        employeeId: application.employeeId,
                        department: application.department,
                        medicalCardNumber: application.cghsCardNumber,
                        cardValidity: new Date(application.cardValidity).toLocaleDateString("en-IN"),
                        wardEntitlement: application.wardEntitlement,
                    },
                    patient: {
                        name: application.patientName,
                        relationship: application.relationshipWithEmployee,
                    },
                    treatment: {
                        hospitalDetails: `${application.hospitalName}, ${application.hospitalAddress} `,
                        priorPermission: application.priorPermission ? "Yes" : "No",
                        emergency: application.emergencyTreatment ? "Yes" : "No",
                        insuranceDetails: application.healthInsurance ? `Yes(₹${application.insuranceAmount || 0})` : "No",
                    },
                    expenses: expenses.map((exp: any) => ({
                        id: exp.id,
                        billNo: exp.billNumber,
                        date: new Date(exp.billDate).toLocaleDateString("en-IN"),
                        description: exp.description,
                        category: "General", // Category not present in DB schema
                        amountClaimed: parseFloat(exp.amountClaimed),
                        amountPassed: parseFloat(exp.amountPassed || 0),
                    })),
                    bankDetails: {
                        bankName: application.bankName,
                        accountNumber: application.accountNumber,
                        ifscCode: application.ifscCode,
                        branchAddress: application.branchAddress,
                    },
                    documents: response.data.documents || [],
                });
            } else {
                setError(response.message || "Failed to fetch claim details");
            }
        } catch (err: any) {
            setError(err.message || "An error occurred while fetching details");
            console.error("Fetch claim details error:", err);
        } finally {
            setLoading(false);
        }
    } finally {
        setLoading(false);
    }
};

const handleViewDocument = async (doc: any) => {
    if (!doc.file_path) return;
    setViewingDoc(doc.id);
    try {
        // Normalize path separators
        const normalizedPath = doc.file_path.replace(/\\/g, "/");
        let cleanPath = normalizedPath;

        // If path contains "uploads/", extract the part from "uploads/" onwards
        // This is a heuristic to handle absolute paths stored in DB like "C:/.../uploads/..."
        if (cleanPath.includes("uploads/")) {
            cleanPath = "/uploads/" + cleanPath.split("uploads/")[1];
        }

        // Use the downloadFile method from api.ts which handles auth
        const blob = await apiService.downloadFile(cleanPath);
        const url = window.URL.createObjectURL(blob);
        window.open(url, "_blank");
    } catch (error) {
        console.error("Error viewing document:", error);
        setError("Failed to view document. Please try again.");
    } finally {
        setViewingDoc(null);
    }
};



const [reviewLoading, setReviewLoading] = useState(false);

const handleStartReview = async (claim: any) => {
    setReviewLoading(true);
    try {
        const response = await apiService.getApplicationById(claim.id);
        if (response.success && response.data) {
            const { application, expenses, documents } = response.data;
            const [selectedClaim, setSelectedClaim] = useState<any | null>(null);
            const [viewingDoc, setViewingDoc] = useState<string | null>(null);

            const { user, loading: authLoading } = useAuth();
                    ...application,
    expenses: expenses || [],
        documents: documents || [],
            // Ensure these fields match what the modal expects
            patient: {
    name: application.patientName,
        relationship: application.relationshipWithEmployee,
                    },
treatment: {
    hospitalDetails: `${application.hospitalName}, ${application.hospitalAddress} `,
        priorPermission: application.priorPermission ? "Yes" : "No",
            emergency: application.emergencyTreatment ? "Yes" : "No",
                insuranceDetails: application.healthInsurance ? `Yes(₹${application.insuranceAmount || 0})` : "No",
                    },
employee: { // Ensure employee details are passed
    name: application.employeeName,
        employeeId: application.employeeId,
            department: application.department,
                medicalCardNumber: application.cghsCardNumber,
                    cardValidity: new Date(application.cardValidity).toLocaleDateString("en-IN"),
                        wardEntitlement: application.wardEntitlement,
                    },
                });
setShowReviewModal(true);
            } else {
    setError(response.message || "Failed to fetch claim details for review");
}
        } catch (err: any) {
    setError(err.message || "An error occurred while fetching details for review");
    console.error("Fetch review details error:", err);
} finally {
    setReviewLoading(false);
}
    };

const handleReviewComplete = () => {
    fetchApplications();
    setShowReviewModal(false);
    setReviewingClaim(null);
};

const filteredClaims = claims.filter(
    (claim) => filterStatus === "all" || claim.status === filterStatus
);

if (selectedClaim) {
    return (
        <div className="max-w-6xl mx-auto">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                <div className="px-6 py-4 border-b border-gray-200 bg-blue-50">
                    <div className="flex items-center justify-between">
                        <div>
                            <h1 className="text-2xl font-semibold text-blue-800">
                                Claim Review
                            </h1>
                            <p className="text-gray-600 mt-1">
                                Tracking ID: {selectedClaim.id}
                            </p>
                        </div>
                        <button
                            onClick={() => setSelectedClaim(null)}
                            className="flex items-center space-x-2 text-blue-600 hover:text-blue-800"
                        >
                            <ArrowLeft className="w-4 h-4" />
                            <span>Back to Dashboard</span>
                        </button>
                    </div>
                </div>

                <div className="p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Claim Details */}
                        <div className="lg:col-span-2 space-y-6">
                            {/* Employee Details */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 mb-3">
                                    Employee Details
                                </h3>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-gray-600">
                                            Name:
                                        </span>
                                        <p className="font-medium">
                                            {selectedClaim.employee.name}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            Employee ID:
                                        </span>
                                        <p className="font-medium">
                                            {
                                                selectedClaim.employee
                                                    .employeeId
                                            }
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            Department:
                                        </span>
                                        <p className="font-medium">
                                            {
                                                selectedClaim.employee
                                                    .department
                                            }
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            CGHS Card:
                                        </span>
                                        <p className="font-medium">
                                            {
                                                selectedClaim.employee
                                                    .medicalCardNumber
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Patient Details */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 mb-3">
                                    Patient Details
                                </h3>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-gray-600">
                                            Patient Name:
                                        </span>
                                        <p className="font-medium">
                                            {selectedClaim.patient.name}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            Relationship:
                                        </span>
                                        <p className="font-medium">
                                            {
                                                selectedClaim.patient
                                                    .relationship
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Treatment Details */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 mb-3">
                                    Treatment Details
                                </h3>
                                <div className="text-sm">
                                    <div className="mb-2">
                                        <span className="text-gray-600">
                                            Hospital:
                                        </span>
                                        <p className="font-medium">
                                            {
                                                selectedClaim.treatment
                                                    .hospitalDetails
                                            }
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div>
                                            <span className="text-gray-600">
                                                Prior Permission:
                                            </span>
                                            <p className="font-medium">
                                                {selectedClaim.treatment
                                                    .priorPermission ===
                                                    "yes"
                                                    ? "Yes"
                                                    : "No"}
                                            </p>
                                        </div>
                                        <div>
                                            <span className="text-gray-600">
                                                Emergency:
                                            </span>
                                            <p className="font-medium">
                                                {selectedClaim.treatment
                                                    .emergency === "yes"
                                                    ? "Yes"
                                                    : "No"}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Expenses */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 mb-3">
                                    Expense Breakdown
                                </h3>
                                <div className="overflow-x-auto">
                                    <table className="min-w-full text-sm">
                                        <thead className="bg-white">
                                            <tr>
                                                <th className="px-3 py-2 text-left font-medium text-gray-700">
                                                    Bill No.
                                                </th>
                                                <th className="px-3 py-2 text-left font-medium text-gray-700">
                                                    Date
                                                </th>
                                                <th className="px-3 py-2 text-left font-medium text-gray-700">
                                                    Description
                                                </th>
                                                <th className="px-3 py-2 text-left font-medium text-gray-700">
                                                    Category
                                                </th>
                                                <th className="px-3 py-2 text-right font-medium text-gray-700">
                                                    Claimed
                                                </th>
                                                <th className="px-3 py-2 text-right font-medium text-gray-700">
                                                    Approved
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-200">
                                            {selectedClaim.expenses.map(
                                                (expense: any) => (
                                                    <tr key={expense.id}>
                                                        <td className="px-3 py-2">
                                                            {expense.billNo}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {expense.date}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {
                                                                expense.description
                                                            }
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            {
                                                                expense.category
                                                            }
                                                        </td>
                                                        <td className="px-3 py-2 text-right font-medium">
                                                            ₹{" "}
                                                            {
                                                                expense.amountClaimed
                                                            }
                                                        </td>
                                                        <td className="px-3 py-2 text-right font-medium text-green-600">
                                                            ₹{" "}
                                                            {
                                                                expense.amountPassed
                                                            }
                                                        </td>
                                                    </tr>
                                                )
                                            )}
                                        </tbody>
                                        <tfoot className="bg-white">
                                            <tr>
                                                <td
                                                    colSpan={4}
                                                    className="px-3 py-2 font-medium text-right"
                                                >
                                                    Total:
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-gray-800">
                                                    ₹{" "}
                                                    {selectedClaim.expenses.reduce(
                                                        (
                                                            total: number,
                                                            expense: any
                                                        ) =>
                                                            total +
                                                            expense.amountClaimed,
                                                        0
                                                    )}
                                                </td>
                                                <td className="px-3 py-2 text-right font-bold text-green-600">
                                                    ₹{" "}
                                                    {selectedClaim.expenses.reduce(
                                                        (
                                                            total: number,
                                                            expense: any
                                                        ) =>
                                                            total +
                                                            expense.amountPassed,
                                                        0
                                                    )}
                                                </td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Actions Panel */}
                        <div className="space-y-4">
                            {/* Bank Details */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 mb-3">
                                    Bank Details
                                </h3>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-gray-600">
                                            Bank Name:
                                        </span>
                                        <p className="font-medium">
                                            {selectedClaim.bankDetails.bankName}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            Account Number:
                                        </span>
                                        <p className="font-medium">
                                            {selectedClaim.bankDetails.accountNumber}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            IFSC Code:
                                        </span>
                                        <p className="font-medium">
                                            {selectedClaim.bankDetails.ifscCode}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-gray-600">
                                            Branch Address:
                                        </span>
                                        <p className="font-medium">
                                            {selectedClaim.bankDetails.branchAddress}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Uploaded Documents */}
                            <div className="bg-gray-50 rounded-lg p-4">
                                <h3 className="font-semibold text-gray-900 mb-3">
                                    Uploaded Documents
                                </h3>
                                {selectedClaim.documents && selectedClaim.documents.length > 0 ? (
                                    <div className="grid grid-cols-1 gap-2">
                                        {selectedClaim.documents.map((doc: any) => (
                                            <div key={doc.id} className="bg-white border border-gray-200 rounded p-3 flex items-center justify-between">
                                                <div className="flex items-center space-x-2 truncate">
                                                    <FileText className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                                    <span className="text-sm text-gray-700 truncate" title={doc.file_name}>
                                                        {doc.file_name}
                                                    </span>
                                                </div>
                                                <div className="flex items-center space-x-2 flex-shrink-0">
                                                    <button
                                                        onClick={() => handleViewDocument(doc)}
                                                        disabled={viewingDoc === doc.id}
                                                        className="text-blue-600 hover:text-blue-800 p-1 flex items-center space-x-1 disabled:opacity-50"
                                                        title="View Document"
                                                    >
                                                        {viewingDoc === doc.id ? (
                                                            <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                                                        ) : (
                                                            <Eye className="w-4 h-4" />
                                                        )}
                                                        <span className="text-xs">View</span>
                                                    </button>
                                                </div>
                                            </div >
                                        ))}
                                    </div >
                                ) : (
                                    <p className="text-sm text-gray-500 italic">No documents uploaded.</p>
                                )}
                            </div >



                            <div className="bg-gray-50 rounded-lg p-4">
                                <h4 className="font-medium text-gray-800 mb-2">
                                    Timeline
                                </h4>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">
                                            Submitted:
                                        </span>
                                        <span>
                                            {selectedClaim.submissionDate}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-600">
                                            Current Status:
                                        </span>
                                        <span className="font-medium">
                                            OBC Review
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div >
                    </div >
                </div >
            </div >
        </div >
    );
}

return (
    <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-200 bg-blue-50">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-2xl font-semibold text-blue-800">
                            OBC/SC/ST Cell Dashboard
                        </h1>
                        <p className="text-gray-600 mt-1">
                            Welcome, {user?.name} | Medical Claims
                            Management
                        </p>
                    </div>
                    {/* <button
                            onClick={() => {
                                logout();
                                navigate("/admin/login");
                            }}
                            className="flex items-center space-x-2 text-red-600 hover:text-red-800"
                        >
                            <LogOut className="w-4 h-4" />
                            <span>Logout</span>
                        </button> */}
                </div>
            </div>

            <div className="p-6">
                {error && (
                    <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
                        <p className="text-red-700">{error}</p>
                        <button
                            onClick={fetchApplications}
                            className="mt-2 text-red-600 hover:text-red-800 underline"
                        >
                            Retry
                        </button>
                    </div>
                )}

                {loading ? (
                    <div className="flex justify-center items-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                        <span className="ml-2 text-gray-600">
                            Loading applications...
                        </span>
                    </div>
                ) : (
                    <>
                        {/* Stats Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
                            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                <div className="flex items-center">
                                    <FileText className="w-8 h-8 text-yellow-600" />
                                    <div className="ml-3">
                                        <p className="text-sm text-yellow-600">
                                            Pending Review
                                        </p>
                                        <p className="text-xl font-semibold text-yellow-800">
                                            {
                                                claims.filter(
                                                    (c) =>
                                                        c.status ===
                                                        "pending"
                                                ).length
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                                <div className="flex items-center">
                                    <FileText className="w-8 h-8 text-green-600" />
                                    <div className="ml-3">
                                        <p className="text-sm text-green-600">
                                            Under Review
                                        </p>
                                        <p className="text-xl font-semibold text-green-800">
                                            {
                                                claims.filter(
                                                    (c) =>
                                                        c.status ===
                                                        "under_review"
                                                ).length
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                <div className="flex items-center">
                                    <FileText className="w-8 h-8 text-blue-600" />
                                    <div className="ml-3">
                                        <p className="text-sm text-blue-600">
                                            Total Claims
                                        </p>
                                        <p className="text-xl font-semibold text-blue-800">
                                            {claims.length}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                                <div className="flex items-center">
                                    <FileText className="w-8 h-8 text-gray-600" />
                                    <div className="ml-3">
                                        <p className="text-sm text-gray-600">
                                            This Month
                                        </p>
                                        <p className="text-xl font-semibold text-gray-800">
                                            {claims.length}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Filters */}
                        <div className="flex items-center space-x-4 mb-6">
                            <div className="flex items-center space-x-2">
                                <Filter className="w-4 h-4 text-gray-500" />
                                <select
                                    value={filterStatus}
                                    onChange={(e) => {
                                        setFilterStatus(e.target.value);
                                    }}
                                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="all">All Claims</option>
                                    <option value="pending">
                                        Pending Review
                                    </option>
                                    <option value="under_review">
                                        Under Review
                                    </option>
                                    <option value="approved">
                                        Approved
                                    </option>
                                    <option value="rejected">
                                        Rejected
                                    </option>
                                </select>
                            </div>
                        </div>

                        {/* Claims Table */}
                        <div className="overflow-x-auto">
                            <table className="min-w-full border border-gray-300">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                            Application Number
                                        </th>
                                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                            Employee Name
                                        </th>
                                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                            Patient Name
                                        </th>
                                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                            Amount Claimed
                                        </th>
                                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                            Submitted Date
                                        </th>
                                        <th className="px-4 py-3 text-left text-sm font-medium text-gray-700">
                                            Status
                                        </th>
                                        <th className="px-4 py-3 text-center text-sm font-medium text-gray-700">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {filteredClaims.map((claim, index) => (
                                        <tr
                                            key={claim.id}
                                            className={
                                                index % 2 === 0
                                                    ? "bg-white"
                                                    : "bg-gray-50"
                                            }
                                        >
                                            <td className="px-4 py-3 text-sm font-mono">
                                                {claim.applicationNumber}
                                            </td>
                                            <td className="px-4 py-3 text-sm">
                                                {claim.employeeName}
                                            </td>
                                            <td className="px-4 py-3 text-sm">
                                                {claim.patientName}
                                            </td>
                                            <td className="px-4 py-3 text-sm font-medium">
                                                ₹{" "}
                                                {claim.totalAmountClaimed.toLocaleString()}
                                            </td>
                                            <td className="px-4 py-3 text-sm">
                                                {new Date(
                                                    claim.submittedAt
                                                ).toLocaleDateString(
                                                    "en-IN"
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadge(
                                                        claim.status
                                                    )}`}
                                                >
                                                    {claim.status
                                                        .charAt(0)
                                                        .toUpperCase() +
                                                        claim.status.slice(
                                                            1
                                                        )}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <div className="flex items-center justify-center space-x-2">
                                                    <button
                                                        onClick={() =>
                                                            handleViewClaim(
                                                                claim
                                                            )
                                                        }
                                                        className="flex items-center space-x-1 text-blue-600 hover:text-blue-800"
                                                        title="Quick View"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                        <span className="text-sm">
                                                            View
                                                        </span>
                                                    </button>
                                                    <button
                                                        onClick={() =>
                                                            handleStartReview(
                                                                claim
                                                            )
                                                        }
                                                        className="flex items-center space-x-1 text-green-600 hover:text-green-800"
                                                        title="Comprehensive Review"
                                                    >
                                                        <ClipboardCheck className="w-4 h-4" />
                                                        <span className="text-sm">
                                                            {reviewLoading && reviewingClaim?.id === claim.id ? "Loading..." : "Review"}
                                                        </span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>

        {/* Comprehensive Review Modal */}
        {showReviewModal && reviewingClaim && (
            <ComprehensiveReviewModal
                application={reviewingClaim}
                isOpen={showReviewModal}
                onClose={() => setShowReviewModal(false)}
                onReviewComplete={handleReviewComplete}
            />
        )}
    </div>
);
};

export default OBCDashboard;

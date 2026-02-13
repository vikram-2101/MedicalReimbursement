import React, { useState, useEffect } from "react";
import { apiService, RetiredRegistrationData } from "../services/api";
import { Check, X, Search, RefreshCw, AlertTriangle, LogOut } from "lucide-react";
import toast, { Toaster } from "react-hot-toast";
import { useNavigate } from "react-router-dom";

interface RetiredRequest extends RetiredRegistrationData {
    id: string;
    status: "pending" | "approved" | "rejected";
    createdAt: string;
}

interface ConfirmationModalProps {
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    confirmColor: "green" | "red";
    onConfirm: () => void;
    onCancel: () => void;
    isProcessing: boolean;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
    isOpen,
    title,
    message,
    confirmLabel,
    confirmColor,
    onConfirm,
    onCancel,
    isProcessing
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
            <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
                <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" aria-hidden="true" onClick={onCancel}></div>

                <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>

                <div className="inline-block align-bottom bg-white rounded-lg px-4 pt-5 pb-4 text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full sm:p-6">
                    <div className="sm:flex sm:items-start">
                        <div className={`mx-auto flex-shrink-0 flex items-center justify-center h-12 w-12 rounded-full ${confirmColor === 'green' ? 'bg-green-100' : 'bg-red-100'} sm:mx-0 sm:h-10 sm:w-10`}>
                            {confirmColor === 'green' ? (
                                <Check className={`h-6 w-6 text-green-600`} />
                            ) : (
                                <AlertTriangle className={`h-6 w-6 text-red-600`} />
                            )}
                        </div>
                        <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left">
                            <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                                {title}
                            </h3>
                            <div className="mt-2">
                                <p className="text-sm text-gray-500">
                                    {message}
                                </p>
                            </div>
                        </div>
                    </div>
                    <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
                        <button
                            type="button"
                            disabled={isProcessing}
                            className={`w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 text-base font-medium text-white ${confirmColor === 'green' ? 'bg-green-600 hover:bg-green-700 focus:ring-green-500' : 'bg-red-600 hover:bg-red-700 focus:ring-red-500'} focus:outline-none focus:ring-2 focus:ring-offset-2 sm:ml-3 sm:w-auto sm:text-sm ${isProcessing ? 'opacity-75 cursor-not-allowed' : ''}`}
                            onClick={onConfirm}
                        >
                            {isProcessing ? 'Processing...' : confirmLabel}
                        </button>
                        <button
                            type="button"
                            disabled={isProcessing}
                            className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:w-auto sm:text-sm"
                            onClick={onCancel}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const AdminRetiredRequests = () => {
    const navigate = useNavigate();
    const [requests, setRequests] = useState<RetiredRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    
    // Modal State
    const [modalOpen, setModalOpen] = useState(false);
    const [selectedRequest, setSelectedRequest] = useState<{id: string, name: string} | null>(null);
    const [actionType, setActionType] = useState<"approve" | "reject" | null>(null);

    const fetchRequests = async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await apiService.getRetiredRequests();
            if (response.success && response.data) {
                const pending = response.data.filter((r: any) => r.status === 'pending');
                setRequests(pending);
            } else {
                setError(response.message || "Failed to fetch requests");
                toast.error(response.message || "Failed to fetch requests");
            }
        } catch (err: any) {
            const msg = err.message || "An error occurred while fetching requests";
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRequests();
    }, []);

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        toast.success("Logged out successfully");
        navigate("/login");
    };

    const confirmAction = async () => {
        if (!selectedRequest || !actionType) return;

        setProcessingId(selectedRequest.id);
        
        try {
            let response;
            if (actionType === "approve") {
                response = await apiService.approveRetiredRequest(selectedRequest.id);
            } else {
                response = await apiService.rejectRetiredRequest(selectedRequest.id);
            }

            if (response.success) {
                toast.success(`Successfully ${actionType}d request for ${selectedRequest.name}`);
                setRequests(prev => prev.filter(req => req.id !== selectedRequest.id));
                setModalOpen(false);
            } else {
                toast.error(`Failed to ${actionType}: ${response.message}`);
            }
        } catch (err: any) {
            toast.error(`Error processing request: ${err.message}`);
        } finally {
            setProcessingId(null);
            // Don't close modal immediately on error so user can see it, but here we toast and close or stay?
            // Usually close if we show toast.
            if (!processingId) { // if fully done
                // setModalOpen(false); // Done above on success. On error we might keep it? Let's close it.
                 setModalOpen(false);
            }
        }
    };

    const openModal = (id: string, name: string, type: "approve" | "reject") => {
        setSelectedRequest({ id, name });
        setActionType(type);
        setModalOpen(true);
    };

    const filteredRequests = requests.filter(req => 
        req.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        req.jnuHealthId.includes(searchTerm)
    );

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <Toaster position="top-right" />
            <div className="md:flex md:items-center md:justify-between mb-8">
                <div className="flex-1 min-w-0">
                    <h2 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:truncate">
                        Retired Faculty Verifications
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                        Manage registration requests from retired faculty members.
                    </p>
                </div>
                <div className="mt-4 flex md:mt-0 md:ml-4 space-x-3">
                     <button
                        onClick={fetchRequests}
                        className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                        <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                    
                </div>
            </div>

            {/* Stats Card */}
            <div className="bg-white overflow-hidden shadow rounded-lg mb-8">
                <div className="px-4 py-5 sm:p-6">
                    <dt className="text-sm font-medium text-gray-500 truncate">
                        Pending Requests
                    </dt>
                    <dd className="mt-1 text-3xl font-semibold text-gray-900">
                        {requests.length}
                    </dd>
                </div>
            </div>

            {/* Filters */}
            <div className="bg-white shadow rounded-lg overflow-hidden mb-6">
                <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center space-x-4">
                    <div className="relative flex-grow max-w-md">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Search className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                            type="text"
                            className="focus:ring-blue-500 focus:border-blue-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md p-2"
                            placeholder="Search by name, email, or health ID..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <div className="flex-shrink-0">
                        <span className="text-sm text-gray-500">
                            Showing {filteredRequests.length} results
                        </span>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                {loading ? (
                    <div className="flex justify-center items-center h-64">
                         <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
                    </div>
                ) : error ? (
                    <div className="p-8 text-center text-red-600">
                        <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-red-500" />
                        <p>{error}</p>
                        <button onClick={fetchRequests} className="mt-4 text-blue-600 hover:text-blue-800 underline">Try again</button>
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <div className="p-12 text-center text-gray-500">
                        <p className="text-lg">No pending requests found.</p>
                        <p className="text-sm mt-2">New registration requests will appear here.</p>
                    </div>
                ) : (
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Status
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Applicant Details
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Health ID & DOB
                                </th>
                                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Submitted
                                </th>
                                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredRequests.map((request) => (
                                <tr key={request.id} className="hover:bg-gray-50 transition-colors">
                                     <td className="px-6 py-4 whitespace-nowrap">
                                        <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                                            {request.status.toUpperCase()}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm font-medium text-gray-900">{request.name}</div>
                                        <div className="text-sm text-gray-500">{request.email}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap">
                                        <div className="text-sm text-gray-900">ID: {request.jnuHealthId}</div>
                                        <div className="text-sm text-gray-500">DOB: {new Date(request.dob).toLocaleDateString()}</div>
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                        {new Date(request.createdAt || new Date()).toLocaleDateString()}
                                    </td>
                                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                        <div className="flex justify-end space-x-3">
                                            <button
                                                onClick={() => openModal(request.id, request.name, 'approve')}
                                                className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                                            >
                                                <Check className="w-4 h-4 mr-1" />
                                                Approve
                                            </button>
                                            <button
                                                onClick={() => openModal(request.id, request.name, 'reject')}
                                                className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
                                            >
                                                <X className="w-4 h-4 mr-1" />
                                                Reject
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                </div>
            </div>

            <ConfirmationModal
                isOpen={modalOpen}
                title={actionType === 'approve' ? 'Approve Request' : 'Reject Request'}
                message={actionType === 'approve' 
                    ? `Are you sure you want to approve ${selectedRequest?.name}? This will create a user account for them.`
                    : `Are you sure you want to REJECT ${selectedRequest?.name}? This action cannot be undone.`
                }
                confirmLabel={actionType === 'approve' ? 'Approve' : 'Reject'}
                confirmColor={actionType === 'approve' ? 'green' : 'red'}
                onConfirm={confirmAction}
                onCancel={() => setModalOpen(false)}
                isProcessing={!!processingId}
            />
        </div>
    );
};

export default AdminRetiredRequests;

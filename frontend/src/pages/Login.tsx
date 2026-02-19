import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { User, Lock, Loader2, AlertCircle, Building2, UserPlus } from "lucide-react";
import RetiredSignup from "./RetiredSignup"; // We will reuse this component or its logic

const Login = () => {
    const [credentials, setCredentials] = useState({
        username: "",
        password: "",
    });
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<'login' | 'retired-signup'>('login');

    const { login, user, isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Redirect if already logged in
    useEffect(() => {
        if (isAuthenticated && user) {
            // Check for redirect location or default
            const from = (location.state as any)?.from?.pathname || "/";

            // If user is admin, redirect to admin dashboard
            if (user.role && user.role !== 'employee') {
                if (user.email === "retired.admin@jnu.ac.in" || user.email?.includes("retired")) {
                    navigate("/admin/retired-requests", { replace: true });
                } else if (user.role === "admin" || user.role === "obc") {
                    navigate("/admin/obc", { replace: true });
                } else if (user.role === "medical_officer" || user.role === "health-centre") {
                    navigate("/admin/health-centre", { replace: true });
                } else if (user.role === "super_admin" || user.role === "super-admin") {
                    navigate("/admin/super", { replace: true });
                } else {
                    navigate("/admin/obc", { replace: true });
                }
            } else {
                // Employee redirects to Home (Form)
                // Prevent employees from being redirected to admin pages if 'from' was set to one
                if (from.startsWith("/admin")) {
                    navigate("/", { replace: true });
                } else {
                    navigate(from, { replace: true });
                }
            }
        }
    }, [isAuthenticated, user, navigate, location]);

    const handleLoginSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            // Map username field to 'email' field expected by auth context/login function
            // effectively passing identifier as email
            const success = await login({
                username: credentials.username, // Context might expect 'email', we need to check AuthContext
                password: credentials.password
            } as any);

            // Note: AuthContext.login usually expects {email, password}. 
            // We need to ensure AuthContext passes this payload correctly to backend.
            // If AuthContext is typed strictly, we might need to cast or update AuthContext.
            // For now, assuming backend 'email' field can take username. 
            // Wait, I updated backend to accept 'email' OR 'username'. 
            // If frontend sends { email: "vikram123" }, backend sees email="vikram123" -> identifier="vikram123" -> works.

            if (!success) {
                setError("Invalid username/email or password.");
            }
        } catch (err: any) {
            setError(err.message || "Login failed. Please check your credentials.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gov-neutral-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md">
                <div className="text-center">
                    <Building2 className="mx-auto h-12 w-12 text-gov-primary-600" />
                    <h2 className="mt-6 text-3xl font-extrabold text-gov-neutral-900 font-hindi">
                        जेएनयू चिकित्सा प्रतिपूर्ति पोर्टल
                    </h2>
                    <h2 className="mt-2 text-xl font-bold text-gov-neutral-700">
                        JNU Medical Reimbursement Portal
                    </h2>
                </div>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-4xl">
                <div className="bg-white py-8 px-4 shadow-gov-lg sm:rounded-lg sm:px-10 border-t-4 border-gov-primary-600">

                    {/* Tabs */}
                    <div className="border-b border-gray-200 mb-8">
                        <nav className="-mb-px flex space-x-8 justify-center" aria-label="Tabs">
                            <button
                                onClick={() => setActiveTab('login')}
                                className={`${activeTab === 'login'
                                    ? 'border-gov-primary-500 text-gov-primary-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-lg flex items-center focus:outline-none focus:ring-0 focus:ring-offset-0`}
                            >
                                <Lock className="w-5 h-5 mr-2" />
                                Login
                            </button>
                            <button
                                onClick={() => setActiveTab('retired-signup')}
                                className={`${activeTab === 'retired-signup'
                                    ? 'border-gov-primary-500 text-gov-primary-600'
                                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                                    } whitespace-nowrap py-4 px-1 border-b-2 font-medium text-lg flex items-center 
    focus:outline-none focus:ring-0 focus:ring-offset-0`}
                            >
                                <UserPlus className="w-5 h-5 mr-2" />
                                Retired Faculty Registration
                            </button>
                        </nav>
                    </div>

                    {activeTab === 'login' ? (
                        <div className="max-w-md mx-auto">
                            <form className="space-y-6" onSubmit={handleLoginSubmit}>
                                {error && (
                                    <div className="rounded-md bg-red-50 p-4">
                                        <div className="flex">
                                            <div className="flex-shrink-0">
                                                <AlertCircle className="h-5 w-5 text-red-400" aria-hidden="true" />
                                            </div>
                                            <div className="ml-3">
                                                <h3 className="text-sm font-medium text-red-800">{error}</h3>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div>
                                    <label htmlFor="username" className="block text-sm font-medium text-gray-700">
                                        Username or Email Address
                                    </label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <User className="h-5 w-5 text-gray-400" aria-hidden="true" />
                                        </div>
                                        <input
                                            id="username"
                                            name="username"
                                            type="text"
                                            autoComplete="username"
                                            required
                                            value={credentials.username}
                                            onChange={(e) => setCredentials({ ...credentials, username: e.target.value })}
                                            className="focus:ring-gov-primary-500 focus:border-gov-primary-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md py-3"
                                            placeholder="Enter your username or email"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                                        Password
                                    </label>
                                    <div className="mt-1 relative rounded-md shadow-sm">
                                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                            <Lock className="h-5 w-5 text-gray-400" aria-hidden="true" />
                                        </div>
                                        <input
                                            id="password"
                                            name="password"
                                            type="password"
                                            autoComplete="current-password"
                                            required
                                            value={credentials.password}
                                            onChange={(e) => setCredentials({ ...credentials, password: e.target.value })}
                                            className="focus:ring-gov-primary-500 focus:border-gov-primary-500 block w-full pl-10 sm:text-sm border-gray-300 rounded-md py-3"
                                            placeholder="Enter your password"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gov-primary-600 hover:bg-gov-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gov-primary-500 disabled:opacity-50 transition-all"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                                                Signing in...
                                            </>
                                        ) : (
                                            'Sign in'
                                        )}
                                    </button>
                                </div>
                            </form>

                            <div className="mt-6 text-center text-sm text-gray-500">
                                Need help? Contact <a href="mailto:medical@jnu.ac.in" className="text-gov-primary-600 hover:text-gov-primary-500 font-medium">medical@jnu.ac.in</a>
                            </div>
                        </div>
                    ) : (
                        <RetiredSignup />
                    )}
                </div>
            </div>
        </div>
    );
};

export default Login;

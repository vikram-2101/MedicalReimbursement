import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import toast, { Toaster } from 'react-hot-toast';
import { apiService, handleApiError } from '../services/api';
import { CheckCircle, AlertCircle, User, Calendar, Mail, FileText, Loader2 } from 'lucide-react';

interface SignupFormInputs {
    name: string;
    email: string;
    jnuHealthId: string;
    dob: string;
}

const RetiredSignup: React.FC = () => {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
        reset
    } = useForm<SignupFormInputs>();

    const onSubmit = async (data: SignupFormInputs) => {
        setIsSubmitting(true);
        try {
            const response = await apiService.registerRetired(data);
            if (response.success) {
                setIsSuccess(true);
                toast.success('Registration request submitted successfully!');
                reset();
            } else {
                toast.error(response.message || 'Registration failed');
            }
        } catch (error: any) {
            console.error('Registration error:', error);
            const errorMessage = handleApiError(error);
            toast.error(errorMessage);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSuccess) {
        return (
            <div className="flex items-center justify-center py-8">
                <div className="w-full space-y-8 bg-white p-6 rounded-xl">
                    <div className="text-center">
                        <div className="mx-auto flex items-center justify-center h-16 w-16 rounded-full bg-green-100 mb-6">
                            <CheckCircle className="h-10 w-10 text-green-600" />
                        </div>
                        <h2 className="text-3xl font-extrabold text-gov-primary-900 mb-2 font-hindi">
                            सफलतापूर्वक जमा किया गया
                        </h2>
                        <h3 className="text-xl font-medium text-gov-neutral-700 mb-4">
                            Submitted Successfully
                        </h3>
                        <p className="text-gov-neutral-600 mb-8">
                            Your registration request has been submitted for admin verification. 
                            You will receive an email with login credentials once approved.
                        </p>
                        <div className="space-y-4">
                            <button
                                onClick={() => setIsSuccess(false)}
                                className="w-full flex justify-center py-3 px-4 border border-gov-neutral-300 text-sm font-medium rounded-md text-gov-neutral-700 bg-white hover:bg-gov-neutral-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gov-primary-500 transition-all"
                            >
                                Submit Another Request
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="py-4 px-4 sm:px-6">
            <Toaster position="top-right" />
            
            <div className="text-center mb-10">
                <h2 className="text-2xl font-extrabold text-gov-primary-900 font-hindi mb-2">
                    सेवानिवृत्त संकाय पंजीकरण
                </h2>
                <h3 className="text-lg font-semibold text-gov-neutral-700">
                    Retired Faculty Registration
                </h3>
                <p className="mt-2 text-sm text-gov-neutral-500">
                    Please enter your details for verification
                </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-lg mx-auto">
                        {/* Name Field */}
                        <div>
                            <label htmlFor="name" className="block text-sm font-medium text-gov-neutral-700 mb-1">
                                Full Name <span className="text-red-500">*</span>
                            </label>
                            <div className="relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <User className="h-5 w-5 text-gov-neutral-400" />
                                </div>
                                <input
                                    id="name"
                                    type="text"
                                    className={`block w-full pl-10 sm:text-sm rounded-md ${
                                        errors.name 
                                            ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500' 
                                            : 'border-gov-neutral-300 focus:ring-gov-primary-500 focus:border-gov-primary-500'
                                    }`}
                                    placeholder="Enter your full name"
                                    {...register('name', { required: 'Full Name is required' })}
                                    aria-invalid={errors.name ? 'true' : 'false'}
                                    disabled={isSubmitting}
                                />
                            </div>
                            {errors.name && (
                                <p className="mt-1 text-sm text-red-600 flex items-center">
                                    <AlertCircle className="w-4 h-4 mr-1" />
                                    {errors.name.message}
                                </p>
                            )}
                        </div>

                        {/* Email Field */}
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-gov-neutral-700 mb-1">
                                Email Address <span className="text-red-500">*</span>
                            </label>
                            <div className="relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Mail className="h-5 w-5 text-gov-neutral-400" />
                                </div>
                                <input
                                    id="email"
                                    type="email"
                                    className={`block w-full pl-10 sm:text-sm rounded-md ${
                                        errors.email 
                                            ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500' 
                                            : 'border-gov-neutral-300 focus:ring-gov-primary-500 focus:border-gov-primary-500'
                                    }`}
                                    placeholder="your.email@example.com"
                                    {...register('email', { 
                                        required: 'Email is required',
                                        pattern: {
                                            value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                                            message: "Invalid email address"
                                        }
                                    })}
                                    aria-invalid={errors.email ? 'true' : 'false'}
                                    disabled={isSubmitting}
                                />
                            </div>
                            {errors.email && (
                                <p className="mt-1 text-sm text-red-600 flex items-center">
                                    <AlertCircle className="w-4 h-4 mr-1" />
                                    {errors.email.message}
                                </p>
                            )}
                        </div>

                        {/* JNU Health ID Field */}
                        <div>
                            <label htmlFor="jnuHealthId" className="block text-sm font-medium text-gov-neutral-700 mb-1">
                                JNU Health ID <span className="text-red-500">*</span>
                            </label>
                            <div className="relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <FileText className="h-5 w-5 text-gov-neutral-400" />
                                </div>
                                <input
                                    id="jnuHealthId"
                                    type="text"
                                    className={`block w-full pl-10 sm:text-sm rounded-md ${
                                        errors.jnuHealthId 
                                            ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500' 
                                            : 'border-gov-neutral-300 focus:ring-gov-primary-500 focus:border-gov-primary-500'
                                    }`}
                                    placeholder="e.g. JNU-RET-1234"
                                    {...register('jnuHealthId', { required: 'JNU Health ID is required' })}
                                    aria-invalid={errors.jnuHealthId ? 'true' : 'false'}
                                    disabled={isSubmitting}
                                />
                            </div>
                            {errors.jnuHealthId && (
                                <p className="mt-1 text-sm text-red-600 flex items-center">
                                    <AlertCircle className="w-4 h-4 mr-1" />
                                    {errors.jnuHealthId.message}
                                </p>
                            )}
                        </div>

                        {/* Date of Birth Field */}
                        <div>
                            <label htmlFor="dob" className="block text-sm font-medium text-gov-neutral-700 mb-1">
                                Date of Birth <span className="text-red-500">*</span>
                            </label>
                            <div className="relative rounded-md shadow-sm">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <Calendar className="h-5 w-5 text-gov-neutral-400" />
                                </div>
                                <input
                                    id="dob"
                                    type="date"
                                    className={`block w-full pl-10 sm:text-sm rounded-md ${
                                        errors.dob 
                                            ? 'border-red-300 text-red-900 placeholder-red-300 focus:ring-red-500 focus:border-red-500' 
                                            : 'border-gov-neutral-300 focus:ring-gov-primary-500 focus:border-gov-primary-500'
                                    }`}
                                    {...register('dob', { required: 'Date of Birth is required' })}
                                    aria-invalid={errors.dob ? 'true' : 'false'}
                                    disabled={isSubmitting}
                                />
                            </div>
                            {errors.dob && (
                                <p className="mt-1 text-sm text-red-600 flex items-center">
                                    <AlertCircle className="w-4 h-4 mr-1" />
                                    {errors.dob.message}
                                </p>
                            )}
                        </div>

                        {/* Submit Button */}
                        <div className="pt-4">
                            <button
                                type="submit"
                                disabled={isSubmitting}
                                className={`w-full flex justify-center py-3 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-gov-primary-600 hover:bg-gov-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gov-primary-500 transition-all ${
                                    isSubmitting ? 'opacity-70 cursor-not-allowed' : ''
                                }`}
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="animate-spin -ml-1 mr-2 h-4 w-4" />
                                        Submitting Request...
                                    </>
                                ) : (
                                    'Register Request'
                                )}
                            </button>
                        </div>
                    </form>
                </div>
                


    );
};

export default RetiredSignup;

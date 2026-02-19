import express, { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { asyncHandler } from "../middleware/errorHandler";
import { getDatabase } from "../database/connection";
import { SupabaseConnection } from "../database/providers/supabase";
import { logger } from "../utils/logger";
import { sendApplicationStatusEmail } from "../utils/email";

const router = express.Router();

// Authentication middleware for review routes
const authenticateToken = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    const token = req.headers.authorization?.replace("Bearer ", "");

    if (!token) {
        res.status(401).json({
            success: false,
            message: "Access token required",
        });
        return;
    }

    try {
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET || "your-secret-key"
        ) as any;

        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
        return;
    }
};

// All routes require authentication
router.use(authenticateToken);

// ============================================
// APPLICATION REVIEWS
// ============================================

/**
 * Create a new review for an application
 * POST /api/reviews/applications/:applicationId
 */
router.post(
    "/applications/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        if (!applicationId) {
            res.status(400).json({
                success: false,
                message: "Application ID is required",
            });
            return;
        }

        const {
            reviewStage,
            decision,
            eligibilityVerified,
            documentsVerified,
            medicalValidityChecked,
            expensesValidated,
            completenessScore,
            documentQualityScore,
            reviewNotes,
            internalRemarks,
            rejectionReasons,
            clarificationNeeded,
            expenseBreakdown, // Array of { expenseId, approvedAmount }
        } = req.body;

        const reviewerId = req.user?.userId;
        const reviewerRole = req.user?.role; // Get role from authenticated user

        if (!reviewerId) {
            logger.error("Review creation failed: No reviewer ID", {
                user: req.user,
                hasUser: !!req.user,
                userId: req.user?.userId,
            });
            res.status(401).json({
                success: false,
                message: "User authentication required",
            });
            return;
        }

        logger.info(`Creating review for application ${applicationId}`, {
            reviewerId,
            reviewerRole,
            userObject: req.user,
            decision,
        });

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("application_reviews")
            .insert({
                application_id: applicationId,
                reviewer_id: reviewerId,
                reviewer_role: reviewerRole,
                review_stage: reviewStage,
                decision,
                eligibility_verified: eligibilityVerified,
                documents_verified: documentsVerified,
                medical_validity_checked: medicalValidityChecked,
                expenses_validated: expensesValidated,
                completeness_score: completenessScore,
                document_quality_score: documentQualityScore,
                review_notes: reviewNotes,
                internal_remarks: internalRemarks,
                rejection_reasons: rejectionReasons,
                clarification_needed: clarificationNeeded,
                review_completed_at: new Date().toISOString(),
            })
            .select()
            .single();

        if (error) throw error;

        // NEW LOGIC: Update Application Status and Send Email
        if (decision === "approved" || decision === "rejected" || decision === "needs_clarification") {
            try {
                const applicationRepo = db.getMedicalApplicationRepository();

                // Determine new status based on decision AND reviewer role
                let newStatus: any = "under_review";
                let emailRemarks = reviewNotes || "";

                if (decision === "approved") {
                    // OBC approval forwards to Health Centre (status = under_review)
                    // Health Centre approval is final (status = approved)
                    if (reviewerRole === "obc" || reviewerRole === "admin") {
                        newStatus = "under_review"; // Forward to Health Centre
                        logger.info(`OBC approved application ${applicationId}, forwarding to Health Centre`);
                    } else if (reviewerRole === "health-centre" || reviewerRole === "medical_officer") {
                        newStatus = "approved"; // Final approval
                        logger.info(`Health Centre approved application ${applicationId}, marking as approved`);
                    } else {
                        newStatus = "approved"; // Default to approved for other roles
                    }
                } else if (decision === "rejected") {
                    newStatus = "rejected";
                    emailRemarks = rejectionReasons ? rejectionReasons.join(", ") : reviewNotes;
                } else if (decision === "needs_clarification") {
                    newStatus = "needs_clarification";
                    emailRemarks = clarificationNeeded ? clarificationNeeded.join(", ") : reviewNotes;
                }

                // Update application status
                await applicationRepo.updateStatus(applicationId, newStatus, reviewerId, reviewNotes);

                logger.info(`Updated application ${applicationId} status to ${newStatus}`);

                // Update expense breakdown if provided (Health Centre approval)
                if (expenseBreakdown && Array.isArray(expenseBreakdown) && expenseBreakdown.length > 0) {
                    const expenseRepo = db.getExpenseItemRepository();
                    let totalApproved = 0;

                    for (const expense of expenseBreakdown) {
                        if (expense.expenseId && expense.approvedAmount !== undefined) {
                            await expenseRepo.updateApprovedAmount(expense.expenseId, expense.approvedAmount);
                            totalApproved += expense.approvedAmount;
                            logger.info(`Updated expense ${expense.expenseId} approved amount to ${expense.approvedAmount}`);
                        }
                    }

                    // Update total approved amount on the application
                    if (totalApproved > 0) {
                        await applicationRepo.update(applicationId, {
                            totalAmountPassed: totalApproved,
                        });
                        logger.info(`Updated application ${applicationId} total approved amount to ${totalApproved}`);
                    }
                }

                // Fetch application details for email
                const application = await applicationRepo.findById(applicationId);

                // Only send email for rejection or clarification (NOT for approved or under_review)
                if (application && application.email && newStatus !== 'approved' && newStatus !== 'under_review') {
                    await sendApplicationStatusEmail(
                        application.email || "",
                        application.employeeName || "Employee",
                        application.applicationNumber || "Unknown",
                        newStatus,
                        emailRemarks
                    );
                    logger.info(`Sent status update email to ${application.email}`);
                }
            } catch (updateError) {
                logger.error("Error updating application status or sending email:", updateError);
                // Throw the error so the review creation fails if status update fails
                throw new Error(`Failed to update application status: ${updateError instanceof Error ? updateError.message : 'Unknown error'}`);
            }
        }

        logger.info(`Review created for application ${applicationId}`, {
            reviewId: data.id,
            decision,
        });

        res.json({
            success: true,
            message: "Review submitted successfully",
            data,
        });
    })
);

/**
 * Get all reviews for an application
 * GET /api/reviews/applications/:applicationId
 */
router.get(
    "/applications/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("application_reviews")
            .select(
                `
                *,
                reviewer:admin_users!reviewer_id(name, email, role)
            `
            )
            .eq("application_id", applicationId)
            .order("created_at", { ascending: false });

        if (error) throw error;

        res.json({
            success: true,
            data: data || [],
        });
    })
);

// ============================================
// REVIEW COMMENTS
// ============================================

/**
 * Add a comment to an application review
 * POST /api/reviews/comments
 */
router.post(
    "/comments",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            reviewId,
            commentType,
            commentText,
            parentCommentId,
            isInternal,
        } = req.body;

        const commenterId = req.user?.userId;
        const commenterName = req.user?.name || "Unknown";
        const commenterRole = req.user?.role || "admin";

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("review_comments")
            .insert({
                application_id: applicationId,
                document_id: null, // document_id is optional in schema, reviewId seems to be missing in schema
                author_id: commenterId,
                comment_type: commentType,
                comment_text: commentText,
                is_internal: isInternal ?? true,
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Comment added successfully",
            data,
        });
    })
);

/**
 * Get all comments for an application
 * GET /api/reviews/comments/:applicationId
 */
router.get(
    "/comments/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;
        const { includeInternal } = req.query;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();

        let query = client
            .from("review_comments")
            .select(`
                *,
                author:admin_users!author_id(name, role)
            `)
            .eq("application_id", applicationId)
            .order("created_at", { ascending: true });

        if (includeInternal === "false") {
            query = query.eq("is_internal", false);
        }

        const { data, error } = await query;

        if (error) throw error;

        // Map data to match frontend expectations
        const mappedData = data.map((comment: any) => ({
            ...comment,
            reviewer_name: comment.author?.name || "Unknown",
            reviewer_role: comment.author?.role || "admin",
            reviewer_id: comment.author_id,
            is_resolved: comment.resolved
        }));

        res.json({
            success: true,
            data: mappedData,
        });
    })
);

/**
 * Resolve a comment
 * PATCH /api/reviews/comments/:commentId/resolve
 */
router.patch(
    "/comments/:commentId/resolve",
    asyncHandler(async (req: Request, res: Response) => {
        const { commentId } = req.params;
        const resolvedBy = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("review_comments")
            .update({
                resolved: true,
                resolved_by: resolvedBy,
                resolved_at: new Date().toISOString(),
            })
            .eq("id", commentId)
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Comment resolved",
            data,
        });
    })
);

// ============================================
// DOCUMENT REVIEWS
// ============================================

/**
 * Review a document
 * POST /api/reviews/documents
 */
router.post(
    "/documents",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            documentId,
            documentType,
            isVerified,
            isAuthentic,
            isLegible,
            isComplete,
            verificationStatus,
            issuesFound,
            verificationNotes,
            replacementRequired,
            additionalDocsNeeded,
        } = req.body;

        const reviewerId = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("document_reviews")
            .insert({
                application_id: applicationId,
                document_id: documentId,
                reviewer_id: reviewerId,
                document_type: documentType,
                is_verified: isVerified,
                is_authentic: isAuthentic,
                is_legible: isLegible,
                is_complete: isComplete,
                verification_status: verificationStatus,
                issues_found: issuesFound,
                verification_notes: verificationNotes,
                replacement_required: replacementRequired,
                additional_docs_needed: additionalDocsNeeded,
                verified_at: isVerified ? new Date().toISOString() : null,
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Document review submitted",
            data,
        });
    })
);

/**
 * Get document reviews for an application
 * GET /api/reviews/documents/:applicationId
 */
router.get(
    "/documents/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("document_reviews")
            .select(
                `
                *,
                reviewer:admin_users!reviewer_id(name, email),
                document:documents(file_name, document_type)
            `
            )
            .eq("application_id", applicationId)
            .order("created_at", { ascending: false });

        if (error) throw error;

        res.json({
            success: true,
            data: data || [],
        });
    })
);

// ============================================
// EXPENSE VALIDATIONS
// ============================================

/**
 * Validate an expense
 * POST /api/reviews/expenses
 */
router.post(
    "/expenses",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            expenseId,
            originalAmount,
            validatedAmount,
            validationStatus,
            isWithinPolicy,
            isReceiptValid,
            isAmountReasonable,
            hasPriorApproval,
            adjustmentReason,
            rejectionReason,
            policyReference,
            appliedRateType,
            rateCalculationDetails,
        } = req.body;

        const validatorId = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("expense_validations")
            .insert({
                application_id: applicationId,
                expense_id: expenseId,
                validator_id: validatorId,
                original_amount: originalAmount,
                validated_amount: validatedAmount,
                validation_status: validationStatus,
                is_within_policy: isWithinPolicy,
                is_receipt_valid: isReceiptValid,
                is_amount_reasonable: isAmountReasonable,
                has_prior_approval: hasPriorApproval,
                adjustment_reason: adjustmentReason,
                rejection_reason: rejectionReason,
                policy_reference: policyReference,
                applied_rate_type: appliedRateType,
                rate_calculation_details: rateCalculationDetails,
                validated_at: new Date().toISOString(),
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Expense validation submitted",
            data,
        });
    })
);

/**
 * Get expense validations for an application
 * GET /api/reviews/expenses/:applicationId
 */
router.get(
    "/expenses/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("expense_validations")
            .select(
                `
                *,
                validator:admin_users!validator_id(name, email),
                expense:expenses(description, bill_number, bill_date, category)
            `
            )
            .eq("application_id", applicationId)
            .order("created_at", { ascending: false });

        if (error) throw error;

        res.json({
            success: true,
            data: data || [],
        });
    })
);

// ============================================
// ELIGIBILITY CHECKS
// ============================================

/**
 * Perform eligibility check
 * POST /api/reviews/eligibility
 */
router.post(
    "/eligibility",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            isScStObcVerified,
            categoryProofValid,
            employeeIdVerified,
            medicalCardValid,
            relationshipVerified,
            hasPendingClaims,
            isWithinLimits,
            isTreatmentCovered,
            priorPermissionStatus,
            eligibilityStatus,
            ineligibilityReasons,
            conditions,
            notes,
        } = req.body;

        const checkerId = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("eligibility_checks")
            .insert({
                application_id: applicationId,
                checker_id: checkerId,
                is_sc_st_obc_verified: isScStObcVerified,
                category_proof_valid: categoryProofValid,
                employee_id_verified: employeeIdVerified,
                medical_card_valid: medicalCardValid,
                relationship_verified: relationshipVerified,
                has_pending_claims: hasPendingClaims,
                is_within_limits: isWithinLimits,
                is_treatment_covered: isTreatmentCovered,
                prior_permission_status: priorPermissionStatus,
                eligibility_status: eligibilityStatus,
                ineligibility_reasons: ineligibilityReasons,
                conditions,
                notes,
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Eligibility check completed",
            data,
        });
    })
);

/**
 * Get eligibility check for an application
 * GET /api/reviews/eligibility/:applicationId
 */
router.get(
    "/eligibility/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();

        const { data, error } = await client
            .from("eligibility_checks")
            .select(
                `
                *,
                checker:admin_users!checker_id(name, email, role)
            `
            )
            .eq("application_id", applicationId)
            .order("checked_at", { ascending: false })
            .limit(1)
            .single();

        if (error && error.code !== "PGRST116") throw error;

        res.json({
            success: true,
            data: data || null,
        });
    })
);

// ============================================
// MEDICAL ASSESSMENTS
// ============================================

/**
 * Perform medical assessment
 * POST /api/reviews/medical
 */
router.post(
    "/medical",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            diagnosisVerified,
            treatmentAppropriate,
            prescriptionValid,
            hospitalEmpaneled,
            treatmentNecessity,
            treatmentDurationAppropriate,
            medicationPrescribedCorrectly,
            concernsRaised,
            requiresSecondOpinion,
            fraudIndicators,
            medicalOpinion,
            recommendedAction,
            alternativeTreatmentSuggested,
        } = req.body;

        const assessorId = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("medical_assessments")
            .insert({
                application_id: applicationId,
                assessor_id: assessorId,
                diagnosis_verified: diagnosisVerified,
                treatment_appropriate: treatmentAppropriate,
                prescription_valid: prescriptionValid,
                hospital_empaneled: hospitalEmpaneled,
                treatment_necessity: treatmentNecessity,
                treatment_duration_appropriate: treatmentDurationAppropriate,
                medication_prescribed_correctly: medicationPrescribedCorrectly,
                concerns_raised: concernsRaised,
                requires_second_opinion: requiresSecondOpinion,
                fraud_indicators: fraudIndicators,
                medical_opinion: medicalOpinion,
                recommended_action: recommendedAction,
                alternative_treatment_suggested: alternativeTreatmentSuggested,
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Medical assessment completed",
            data,
        });
    })
);

/**
 * Get medical assessment for an application
 * GET /api/reviews/medical/:applicationId
 */
router.get(
    "/medical/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("medical_assessments")
            .select(
                `
                *,
                assessor:admin_users!assessor_id(name, email, role)
            `
            )
            .eq("application_id", applicationId)
            .order("assessed_at", { ascending: false })
            .limit(1)
            .single();

        if (error && error.code !== "PGRST116") throw error;

        res.json({
            success: true,
            data: data || null,
        });
    })
);

// ============================================
// REVIEW TIMELINE
// ============================================

/**
 * Get complete review timeline for an application
 * GET /api/reviews/timeline/:applicationId
 */
router.get(
    "/timeline/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("review_timeline")
            .select("*")
            .eq("application_id", applicationId)
            .order("created_at", { ascending: true });

        if (error) throw error;

        res.json({
            success: true,
            data: data || [],
        });
    })
);

/**
 * Add manual timeline entry
 * POST /api/reviews/timeline
 */
router.post(
    "/timeline",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            actionType,
            actionDescription,
            previousStatus,
            newStatus,
            metadata,
        } = req.body;

        const actorId = req.user?.userId;
        const actorName = req.user?.name || "Unknown";
        const actorRole = req.user?.role || "admin";

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("review_timeline")
            .insert({
                application_id: applicationId,
                actor_id: actorId,
                actor_name: actorName,
                actor_role: actorRole,
                action_type: actionType,
                action_description: actionDescription,
                previous_status: previousStatus,
                new_status: newStatus,
                metadata,
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Timeline entry added",
            data,
        });
    })
);

// ============================================
// REVIEW ASSIGNMENTS
// ============================================

/**
 * Assign application for review
 * POST /api/reviews/assign
 */
router.post(
    "/assign",
    asyncHandler(async (req: Request, res: Response) => {
        const {
            applicationId,
            assignedTo,
            assignmentType,
            priority,
            dueDate,
            notes,
        } = req.body;

        const assignedBy = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("review_assignments")
            .insert({
                application_id: applicationId,
                assigned_to: assignedTo,
                assigned_by: assignedBy,
                assignment_type: assignmentType,
                priority: priority || "normal",
                due_date: dueDate,
                notes,
            })
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Review assigned successfully",
            data,
        });
    })
);

/**
 * Get pending reviews for a user
 * GET /api/reviews/my-assignments
 */
router.get(
    "/my-assignments",
    asyncHandler(async (req: Request, res: Response) => {
        const userId = req.user?.userId;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("pending_reviews")
            .select("*")
            .eq("assigned_to", userId);

        if (error) throw error;

        res.json({
            success: true,
            data: data || [],
        });
    })
);

/**
 * Update assignment status
 * PATCH /api/reviews/assignments/:assignmentId
 */
router.patch(
    "/assignments/:assignmentId",
    asyncHandler(async (req: Request, res: Response) => {
        const { assignmentId } = req.params;
        const { status } = req.body;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();

        const updates: any = { status };

        if (status === "in_progress") {
            updates.started_at = new Date().toISOString();
        } else if (status === "completed") {
            updates.completed_at = new Date().toISOString();
        }

        const { data, error } = await client
            .from("review_assignments")
            .update(updates)
            .eq("id", assignmentId)
            .select()
            .single();

        if (error) throw error;

        res.json({
            success: true,
            message: "Assignment updated",
            data,
        });
    })
);

// ============================================
// REVIEW SUMMARY
// ============================================

/**
 * Get comprehensive review summary
 * GET /api/reviews/summary/:applicationId
 */
router.get(
    "/summary/:applicationId",
    asyncHandler(async (req: Request, res: Response) => {
        const { applicationId } = req.params;

        const db = await getDatabase();
        const client = (db as SupabaseConnection).getClient();
        const { data, error } = await client
            .from("application_review_summary")
            .select("*")
            .eq("application_id", applicationId)
            .single();

        if (error && error.code !== "PGRST116") throw error;

        res.json({
            success: true,
            data: data || null,
        });
    })
);

export default router;

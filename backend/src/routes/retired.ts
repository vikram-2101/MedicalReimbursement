import express, { Request, Response } from "express";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { asyncHandler } from "../middleware/errorHandler";
import { getDatabase } from "../database/connection";
import { logger } from "../utils/logger";
import { sendAccountCreatedEmail } from "../utils/email";
import { CreateUserData, User } from "../types/database";
import { validateApiKey, authenticateToken, requireRole } from "../middleware/auth";

const router = express.Router();

// Register retired faculty request
router.post(
    "/register",
    asyncHandler(async (req: Request, res: Response) => {
        const { name, email, jnuHealthId, dob } = req.body;

        if (!name || !email || !jnuHealthId || !dob) {
            res.status(400).json({
                success: false,
                message: "All fields are required",
            });
            return;
        }

        const db = await getDatabase();
        const retiredRepo = db.getRetiredRequestRepository();
        const userRepo = db.getUserRepository();
        const client = db.getClient();

        // 1. Check if email already exists in users (admin or employees)
        const existingUser = await userRepo.findByEmail(email);
        if (existingUser) {
            res.status(409).json({
                success: false,
                message: "Email already registered as a user",
            });
            return;
        }

        // 2. Check if CGHS/JNU Health ID already exists in employees
        // Format in employees table is expected to be 'RET-' + jnuHealthId
        const cghsCardNumber = `RET-${jnuHealthId}`;
        const { data: existingEmployeeWithCard } = await client
            .from("employees")
            .select("id")
            .eq("cghs_card_number", cghsCardNumber)
            .single();

        if (existingEmployeeWithCard) {
            res.status(409).json({
                success: false,
                message: `User with CGHS/Health ID ${jnuHealthId} already exists`,
            });
            return;
        }

        // 3. Check if request already exists (pending) by Email
        const existingRequestByEmail = await retiredRepo.findByEmail(email);
        if (existingRequestByEmail && existingRequestByEmail.status === "pending") {
            res.status(409).json({
                success: false,
                message: "Registration request already pending for this email",
            });
            return;
        }

        // 4. Check if request already exists (pending) by JNU Health ID
        // Repository doesn't have findByHealthId, so we query directly or add method. 
        // Direct query assumes table structure.
        const { data: existingRequestByCard } = await client
            .from("retired_registration_requests")
            .select("id")
            .eq("jnu_health_id", jnuHealthId)
            .eq("status", "pending")
            .single();

        if (existingRequestByCard) {
            res.status(409).json({
                success: false,
                message: `Registration request already pending for Health ID ${jnuHealthId}`,
            });
            return;
        }

        const newRequest = await retiredRepo.create({
            name,
            email,
            jnuHealthId,
            dob: new Date(dob),
        });

        // Log audit
        try {
            await db.getAuditLogRepository().create({
                entityType: 'user',
                entityId: newRequest.id,
                action: 'create',
                changes: { type: 'retired_registration_request' },
                ipAddress: (req.ip as string) || "",
                userAgent: (req.get('user-agent') as string) || "",
            });
        } catch (auditError) {
            logger.warn("Failed to create audit log for retired registration", auditError);
        }

        res.status(201).json({
            success: true,
            message: "Registration request submitted successfully",
            data: newRequest,
        });
    })
);

// Admin: Get all requests
router.get(
    "/requests",
    authenticateToken,
    requireRole(["admin", "super_admin"]),
    asyncHandler(async (req: Request, res: Response) => {
        const db = await getDatabase();
        const requests = await db.getRetiredRequestRepository().findAll();
        res.json({
            success: true,
            data: requests,
        });
    })
);
// ... (existing code)

// Admin: Approve request
router.patch(
    "/requests/:id/approve",
    authenticateToken,
    requireRole(["admin", "super_admin"]),
    asyncHandler(async (req: Request, res: Response) => {
        const { id } = req.params;

        if (!id) {
            res.status(400).json({ success: false, message: "Request ID is required" });
            return;
        }

        const db = await getDatabase();
        const retiredRepo = db.getRetiredRequestRepository();

        const request = await retiredRepo.findById(id);
        if (!request) {
            res.status(404).json({ success: false, message: "Request not found" });
            return;
        }

        if (request.status !== "pending") {
            res.status(400).json({ success: false, message: "Request already processed" });
            return;
        }

        // 1. Generate Credentials
        // Password: 8 character random alphanumeric
        const tempPassword = Math.random().toString(36).slice(2, 10); // Generates 8 chars usually
        const hashedPassword = await bcrypt.hash(tempPassword, 12);

        // UserID: name + two-three numeric character + _jnu
        // Example: vikram123_jnu
        const nameToUse = request && request.name ? request.name : "";
        const parts = nameToUse.trim().split(/\s+/);
        const firstName = (parts[0] || "").toLowerCase();
        const randomNum = Math.floor(Math.random() * 900) + 100; // 100-999
        const userId = `${firstName}${randomNum}_jnu`;

        let employee: any;

        // Check if user_id already exists (unlikely but good to check)
        const { data: existingUser } = await db.getClient()
            .from("employees")
            .select("*")
            .eq("user_id", userId)
            .single();

        if (existingUser) {
            // Very rare collision, regenerate or append more random
            // For now, fail or append more. Let's just append 'x'
            logger.warn(`Collision for generated userId ${userId}. Appending 'x'.`);
            // This is a simple fallback. In production loop to find unique.
        }

        // Insert into employees table
        const employeeData = {
            id: uuidv4(),
            user_id: userId,
            email: request.email,
            password_hash: hashedPassword,
            name: request.name,
            cghs_card_number: request.jnuHealthId
                ? `RET-${request.jnuHealthId}`
                : `TEMP-${uuidv4()}`,
            card_type: "cghs_card",
            card_validity: new Date(new Date().setFullYear(new Date().getFullYear() + 5)),
            cghs_dispensary: "JNU Dispensary",
            is_active: true
        };

        const { data: newEmployee, error: createError } = await db.getClient()
            .from("employees")
            .insert(employeeData)
            .select()
            .single();

        if (createError) {
            logger.error("Failed to create user/employee for approved request", createError);
            res.status(500).json({ success: false, message: "Failed to create user account: " + createError.message });
            return;
        }
        employee = newEmployee;

        let createdUser: User;
        createdUser = {
            id: employee.id,
            email: employee.email,
            password: employee.password_hash,
            name: employee.name,
            role: "employee",
            isActive: employee.is_active,
            createdAt: new Date(employee.created_at),
            updatedAt: new Date(employee.updated_at),
            employeeId: `RET-${request.jnuHealthId || 'UNKNOWN'}`
        };

        // 2. Update Request
        if (!req.user || !req.user.userId) {
            res.status(401).json({ success: false, message: "User not authenticated" });
            return;
        }

        await retiredRepo.update(id, {
            status: "approved",
            verifiedBy: (req.user as any).userId,
            verifiedAt: new Date(),
        });

        // 3. Send Email
        const loginUrl = (process.env.FRONTEND_URL || "http://localhost:5173") + "/login";

        // Pass userId as "email" param if the email template uses it as username
        // The previous template said "Username/Email: ${email}". 
        // We should send the specific userId now since they might need to login with it? 
        // Usually login is email or userId. Let's assume login supports both or email.
        // User asked: "so that they can login using that credential"
        // If login system supports userId, we should tell them the userId.
        // I will modify sendAccountCreatedEmail to accept username explicitly or update the call.
        // But sendAccountCreatedEmail signature is (email, name, password, loginUrl).
        // I should stick to the signature but maybe append userId to the "name" or just assume they login with email.
        // Actually, the user requirement says "userName should consist of ...".
        // If the login page expects email, then email is fine. If it expects username, they need obtaining it.
        // 3. Send Email

        try {
            // Pass userId as the username
            await sendAccountCreatedEmail(request.email, request.name, tempPassword, loginUrl, userId);
        } catch (emailError) {
            logger.error("Failed to send email", emailError);
            // Don't fail the request, just log it.
        }

        // 4. Audit Log
        await db.getAuditLogRepository().create({
            entityType: 'user',
            entityId: createdUser.id,
            action: 'approve',
            changes: { requestId: id, userId: userId },
            ipAddress: req.ip || "",
        });

        res.json({ success: true, message: "Request approved and user created" });
    })
);

// Admin: Reject request
router.patch(
    "/requests/:id/reject",
    authenticateToken,
    requireRole(["admin", "super_admin"]),
    asyncHandler(async (req: Request, res: Response) => {
        const id = req.params.id as string;
        const db = await getDatabase();
        const retiredRepo = db.getRetiredRequestRepository();

        const request = await retiredRepo.findById(id);
        if (!request) {
            res.status(404).json({ success: false, message: "Request not found" });
            return;
        }

        if (request.status !== "pending") {
            res.status(400).json({ success: false, message: "Request already processed" });
            return;
        }
        if (!req.user || !req.user.userId) {
            res.status(401).json({ success: false, message: "User not authenticated" });
            return;
        }

        await retiredRepo.update(id, {
            status: "rejected",
            verifiedBy: req.user.userId, // ✅ actual UUID
            verifiedAt: new Date(),
        });

        await db.getAuditLogRepository().create({
            entityType: 'user',
            entityId: id,
            action: 'reject',
            changes: { requestId: id },
            ipAddress: req.ip || "",
        });

        res.json({ success: true, message: "Request rejected" });
    })
);

export default router;

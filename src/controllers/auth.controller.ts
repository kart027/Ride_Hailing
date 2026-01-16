import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt, { SignOptions } from 'jsonwebtoken';
import { User, Driver } from '../models';
import { UserRole, VehicleTier } from '../models';
import { config } from '../config/config';

export const register = async (req: Request, res: Response) => {
    try {
        const { email, phone, name, password, role } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({
            where: {
                [require('sequelize').Op.or]: [{ email }, { phone }],
            },
        });

        if (existingUser) {
            return res.status(409).json({ error: 'User already exists with this email or phone' });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create user
        const user = await User.create({
            email,
            phone,
            name,
            role: role as UserRole,
            passwordHash,
        });

        // Generate JWT
        // @ts-ignore - TypeScript has false positive with jwt.sign options
        const token = jwt.sign(
            { userId: user.id, role: user.role },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn }
        );

        res.status(201).json({
            success: true,
            data: {
                userId: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token,
            },
        });
    } catch (error) {
        console.error('Register error:', error);
        res.status(500).json({ error: 'Failed to register user' });
    }
};

export const registerDriver = async (req: Request, res: Response) => {
    try {
        const {
            email,
            phone,
            name,
            password,
            vehicleTier,
            vehicleNumber,
            vehicleModel,
            licenseNumber,
        } = req.body;

        // Check if user already exists
        const existingUser = await User.findOne({
            where: {
                [require('sequelize').Op.or]: [{ email }, { phone }],
            },
        });

        if (existingUser) {
            return res.status(409).json({ error: 'User already exists with this email or phone' });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 10);

        // Create user and driver in transaction
        const result = await require('../config/database').default.transaction(async (t: any) => {
            const user = await User.create({
                email,
                phone,
                name,
                role: UserRole.DRIVER,
                passwordHash,
            }, { transaction: t });

            const driver = await Driver.create({
                userId: user.id,
                vehicleTier: vehicleTier as VehicleTier,
                vehicleNumber,
                vehicleModel,
                licenseNumber,
            }, { transaction: t });

            return { user, driver };
        });

        // Generate JWT
        // @ts-ignore - TypeScript has false positive with jwt.sign options
        const token = jwt.sign(
            { userId: result.user.id, role: result.user.role },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn }
        );

        res.status(201).json({
            success: true,
            data: {
                userId: result.user.id,
                driverId: result.driver.id,
                name: result.user.name,
                email: result.user.email,
                role: result.user.role,
                token,
            },
        });
    } catch (error) {
        console.error('Register driver error:', error);
        res.status(500).json({ error: 'Failed to register driver' });
    }
};

export const login = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;

        // Find user
        const user = await User.findOne({
            where: { email },
            include: [{ model: Driver, as: 'driver' }],
        });

        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Verify password
        const validPassword = await bcrypt.compare(password, user.passwordHash);

        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Generate JWT
        // @ts-ignore - TypeScript has false positive with jwt.sign options
        const token = jwt.sign(
            { userId: user.id, role: user.role },
            config.jwt.secret,
            { expiresIn: config.jwt.expiresIn }
        );

        const driver = (user as any).driver;

        res.json({
            success: true,
            data: {
                userId: user.id,
                driverId: driver?.id,
                name: user.name,
                email: user.email,
                role: user.role,
                token,
            },
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Failed to login' });
    }
};

export const getMe = async (req: Request, res: Response) => {
    try {
        const userId = req.user!.userId;

        const user = await User.findByPk(userId, {
            include: [{ model: Driver, as: 'driver' }],
            attributes: { exclude: ['passwordHash'] },
        });

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        res.json({
            success: true,
            data: user,
        });
    } catch (error) {
        console.error('Get me error:', error);
        res.status(500).json({ error: 'Failed to fetch user' });
    }
};

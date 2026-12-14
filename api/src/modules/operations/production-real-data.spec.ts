import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { OperationsService } from './operations.service';
import { OrdersService } from '../orders/orders.service';
import { PricingService } from '../pricing/pricing.service';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { JwtStrategy } from '../auth/jwt.strategy';
import { OperationsController } from './operations.controller';
import { PaymentsService } from '../payments/payments.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/auth.guard';
import { ROLES_KEY } from '../../common/decorators/auth.decorator';
import { UserRole } from '../../common/types/roles';

describe('Production Real Data & Empty-DB Guarantees', () => {
  describe('OperationsService.getExecutiveTelemetry', () => {
    it('returns zero revenue, null growth, empty machines, and null benchmarks when DB is empty', async () => {
      const mockPrisma: any = {
        order: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        machineWorkCenter: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        jobCard: {
          findMany: jest.fn().mockResolvedValue([]),
        },
        qCChecklist: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };

      const service = new OperationsService(
        mockPrisma,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const result = await service.getExecutiveTelemetry(7);

      expect(result.totalRevenue).toBe(0);
      expect(result.priorRevenue).toBe(0);
      expect(result.orderCount).toBe(0);
      expect(result.revenueGrowthPercent).toBeNull();
      expect(result.machines).toEqual([]);
      expect(result.benchmarks).toEqual({
        preflightPassRate: null,
        preflightTotal: 0,
        dispatchSlaCompliance: null,
        slaOrderTotal: 0,
        avgTurnaroundHours: null,
        dispatchedTotal: 0,
        finalQcPassRate: null,
        finalQcTotal: 0,
      });
    });

    it('updates revenue, growth %, machine utilization, and QC/SLA rates when real records exist', async () => {
      const now = new Date();
      const createdAt = new Date(now.getTime() - 4 * 3600000);

      const mockPrisma: any = {
        order: {
          findMany: jest
            .fn()
            // currentOrders
            .mockResolvedValueOnce([
              { id: 'ord-1', totalAmount: 2500, paidAmount: 2500, createdAt, status: 'PRINTING', slaStatus: 'ON_TIME' },
            ])
            // priorOrders
            .mockResolvedValueOnce([
              { id: 'ord-0', totalAmount: 2000 },
            ])
            // nonCancelledOrdersForSla
            .mockResolvedValueOnce([
              { id: 'ord-1', slaStatus: 'ON_TIME' },
              { id: 'ord-2', slaStatus: 'DELAYED' },
            ])
            // dispatchedOrders
            .mockResolvedValueOnce([
              { createdAt, updatedAt: now },
            ]),
        },
        machineWorkCenter: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'm-1', name: 'Press Alpha', code: 'PRESS_01', type: 'OFFSET', hourlyCapacity: 5000, isActive: true },
          ]),
        },
        jobCard: {
          findMany: jest.fn().mockResolvedValue([
            { id: 'jc-1', machineId: 'm-1', status: 'PRINTING' },
          ]),
        },
        qCChecklist: {
          findMany: jest.fn().mockResolvedValue([
            { type: 'PRE_PRODUCTION', outcome: 'PASS' },
            { type: 'FINAL_QC', outcome: 'PASS' },
            { type: 'FINAL_QC', outcome: 'FAIL' },
          ]),
        },
      };

      const service = new OperationsService(
        mockPrisma,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const result = await service.getExecutiveTelemetry(7);

      expect(result.totalRevenue).toBe(2500);
      expect(result.priorRevenue).toBe(2000);
      expect(result.revenueGrowthPercent).toBe(25);
      expect(result.machines).toHaveLength(1);
      expect(result.machines[0]).toMatchObject({
        id: 'm-1',
        name: 'Press Alpha',
        activeJobs: 1,
        runningJobs: 1,
        status: 'RUNNING',
      });
      expect(result.benchmarks.preflightPassRate).toBe(100);
      expect(result.benchmarks.dispatchSlaCompliance).toBe(50);
      expect(result.benchmarks.avgTurnaroundHours).toBe(4);
      expect(result.benchmarks.finalQcPassRate).toBe(50);
    });
  });

  describe('OrdersService.listCustomers', () => {
    it('returns empty customer list and zeroed metrics on empty DB', async () => {
      const mockPrisma: any = {
        customer: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };
      const service = new OrdersService(
        mockPrisma,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const res = await service.listCustomers();
      expect(res.data).toEqual([]);
      expect(res.metrics).toEqual({
        totalCustomers: 0,
        corporateCustomers: 0,
        totalBilling: 0,
        totalPaid: 0,
        totalReceivable: 0,
        collectionRatePercent: null,
      });
    });

    it('aggregates real customer orders and receivable balances accurately', async () => {
      const now = new Date();
      const mockPrisma: any = {
        customer: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'c-1',
              fullName: 'Arjun Mehta',
              email: 'arjun@company.in',
              phone: '+919800000001',
              companyName: 'Mehta Prints LLP',
              gstin: '27AAACM0000A1Z1',
              createdAt: now,
              addresses: [{ city: 'Mumbai', state: 'Maharashtra' }],
              orders: [
                {
                  id: 'o-1',
                  orderNumber: 'PB-1001',
                  status: 'PRINTING',
                  totalAmount: 1000,
                  paidAmount: 600,
                  balanceAmount: 400,
                  paymentStatus: 'PARTIALLY_PAID',
                  createdAt: now,
                },
              ],
            },
          ]),
        },
      };
      const service = new OrdersService(
        mockPrisma,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
        {} as any,
      );

      const res = await service.listCustomers();
      expect(res.data).toHaveLength(1);
      expect(res.data[0].totalBilling).toBe(1000);
      expect(res.data[0].pendingBalance).toBe(400);
      expect(res.metrics.collectionRatePercent).toBe(60);
      expect(res.metrics.totalReceivable).toBe(400);
    });
  });

  describe('PricingService.getCatalogRates', () => {
    it('returns empty arrays when no products or machines exist in DB', async () => {
      const mockPrisma: any = {
        product: { findMany: jest.fn().mockResolvedValue([]) },
        machineWorkCenter: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const service = new PricingService(mockPrisma, {} as any, {} as any);
      const res = await service.getCatalogRates();
      expect(res).toEqual({ products: [], machines: [] });
    });
  });

  describe('Auth & Staff Route Security', () => {
    it('protects /auth/staff endpoints with JwtAuthGuard, RolesGuard, and manager roles', () => {
      for (const methodName of [
        'listStaff',
        'createStaff',
        'updateStaff',
        'deleteStaff',
        'resetPassword',
      ] as const) {
        const handler = AuthController.prototype[methodName];
        const guards = Reflect.getMetadata(GUARDS_METADATA, handler);
        const roles = Reflect.getMetadata(ROLES_KEY, handler);
        expect(guards).toEqual([JwtAuthGuard, RolesGuard]);
        expect(roles).toEqual([UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER]);
      }
    });

    it('does not allow hardcoded Admin@12345 backdoor login when passwordHash does not match', async () => {
      const realHash = await bcrypt.hash('DifferentSecret#99', 10);
      const mockPrisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'u-1',
            email: 'admin@printbazzar.com',
            passwordHash: realHash,
            isActive: true,
            role: UserRole.ADMIN_MANAGER,
          }),
        },
      };
      const service = new AuthService(mockPrisma, { sign: jest.fn() } as any);
      await expect(
        service.login({ email: 'admin@printbazzar.com', password: 'Admin@12345' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('rejects disabled users on login and rejects disabled/deleted users in JwtStrategy', async () => {
      const realHash = await bcrypt.hash('ValidPass#99', 10);
      const mockPrisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'u-disabled',
            email: 'disabled@printbazzar.com',
            passwordHash: realHash,
            isActive: false,
            role: UserRole.OPERATIONAL_MANAGER,
          }),
        },
      };
      const service = new AuthService(mockPrisma, { sign: jest.fn() } as any);
      await expect(
        service.login({ email: 'disabled@printbazzar.com', password: 'ValidPass#99' }),
      ).rejects.toThrow(UnauthorizedException);

      const strategy = new JwtStrategy(mockPrisma);
      await expect(
        strategy.validate({ sub: 'u-disabled', email: 'disabled@printbazzar.com', role: UserRole.OPERATIONAL_MANAGER }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('denies non-manager staff self role-escalation on /auth/staff and blocks CUSTOMER from ERP admin routes', () => {
      const rolesGuard = new RolesGuard({
        getAllAndOverride: jest.fn().mockReturnValue([UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER]),
      } as any);

      expect(() =>
        rolesGuard.canActivate({
          getHandler: jest.fn(),
          getClass: jest.fn(),
          switchToHttp: () => ({
            getRequest: () => ({ user: { sub: 'u-op', role: UserRole.PRODUCTION_OPERATOR } }),
          }),
        } as any),
      ).toThrow(ForbiddenException);

      const opsRoles = Reflect.getMetadata(ROLES_KEY, OperationsController.prototype.getDashboard);
      expect(opsRoles).toBeDefined();
      expect(opsRoles).not.toContain(UserRole.CUSTOMER);
    });

    it('verifies expired and invalid-signature JWTs are rejected', () => {
      const secret = 'test_jwt_secret_at_least_32_characters_long';
      const expiredToken = jwt.sign({ sub: 'u-1', role: UserRole.ADMIN_MANAGER }, secret, { expiresIn: -10 });
      expect(() => jwt.verify(expiredToken, secret)).toThrow();
      const validToken = jwt.sign({ sub: 'u-1', role: UserRole.ADMIN_MANAGER }, secret, { expiresIn: 60 });
      expect(() => jwt.verify(validToken, 'wrong_secret_at_least_32_characters_long')).toThrow();
    });

    it('generates unique random temporary passwords instead of hardcoded defaults on staff password reset', async () => {
      const mockPrisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue({ id: 'u-1', email: 'staff@printbazzar.com' }),
          update: jest.fn().mockResolvedValue({}),
        },
      };
      const service = new AuthService(mockPrisma, { sign: jest.fn() } as any);
      const reset1 = await service.resetStaffPassword('u-1');
      const reset2 = await service.resetStaffPassword('u-1');
      expect(reset1.password).toBeTruthy();
      expect(reset1.password).not.toBe('Admin@12345');
      expect(reset1.password).not.toBe(reset2.password);
    });
  });

  describe('PaymentsService Razorpay Hardening', () => {
    it('rejects createPaymentIntent with explicit configuration error instead of returning order_mock_', async () => {
      const origKey = process.env.RAZORPAY_KEY_ID;
      const origSecret = process.env.RAZORPAY_KEY_SECRET;
      delete process.env.RAZORPAY_KEY_ID;
      delete process.env.RAZORPAY_KEY_SECRET;

      try {
        const mockPrisma: any = {
          order: {
            findUnique: jest.fn().mockResolvedValue({
              id: 'ord-1',
              orderNumber: 'PB-1',
              totalAmount: 500,
              paymentStatus: 'PENDING',
            }),
          },
        };
        const service = new PaymentsService(
          mockPrisma,
          {} as any,
          {} as any,
          {} as any,
        );
        await expect(service.createPaymentIntent({ orderId: 'ord-1' })).rejects.toThrow(
          BadRequestException,
        );
      } finally {
        if (origKey !== undefined) process.env.RAZORPAY_KEY_ID = origKey;
        if (origSecret !== undefined) process.env.RAZORPAY_KEY_SECRET = origSecret;
      }
    });
  });
});

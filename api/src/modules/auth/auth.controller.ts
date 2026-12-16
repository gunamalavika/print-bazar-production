import { Controller, Post, Get, Put, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService, RegisterUserDto, LoginDto } from './auth.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/auth.guard';
import { Roles, CurrentUser } from '../../common/decorators/auth.decorator';
import { JwtPayload, UserRole } from '../../common/types/roles';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new customer or staff member' })
  async register(@Body() body: RegisterUserDto) {
    return this.authService.register(body);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login with email/mobile and receive JWT authentication token' })
  async login(@Body() body: LoginDto) {
    return this.authService.login(body);
  }

  @Post('logout')
  @ApiOperation({ summary: 'Logout and terminate active session' })
  async logout() {
    return { success: true, message: 'Session terminated successfully' };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get profile details of the authenticated user' })
  async getProfile(@CurrentUser() user: JwtPayload) {
    return this.authService.getMe(user.sub);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update profile details of the authenticated customer' })
  async updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body() body: { fullName?: string; phone?: string; companyName?: string; gstin?: string },
  ) {
    return this.authService.updateProfile(user.sub, body);
  }

  @Get('addresses')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List saved addresses for the authenticated customer' })
  async listAddresses(@CurrentUser() user: JwtPayload) {
    return this.authService.listAddresses(user.sub);
  }

  @Post('addresses')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new saved address for the authenticated customer' })
  async createAddress(@CurrentUser() user: JwtPayload, @Body() body: any) {
    return this.authService.createAddress(user.sub, body);
  }

  @Patch('addresses/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a saved address belonging to the authenticated customer' })
  async updateAddress(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() body: any) {
    return this.authService.updateAddress(user.sub, id, body);
  }

  @Delete('addresses/:id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a saved address belonging to the authenticated customer' })
  async deleteAddress(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.authService.deleteAddress(user.sub, id);
  }

  @Patch('addresses/:id/default')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set a saved address as default for the authenticated customer' })
  async setDefaultAddress(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.authService.setDefaultAddress(user.sub, id);
  }

  @Get('staff')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List all staff users in enterprise' })
  async listStaff() {
    return this.authService.listStaff();
  }

  @Post('staff')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create or upsert staff user with enterprise role and password' })
  async createStaff(@Body() body: any) {
    return this.authService.createOrUpdateStaff(body);
  }

  @Put('staff/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update staff user' })
  async updateStaff(@Param('id') id: string, @Body() body: any) {
    return this.authService.updateStaff(id, body);
  }

  @Delete('staff/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete or deactivate staff user' })
  async deleteStaff(@Param('id') id: string) {
    return this.authService.deleteStaff(id);
  }

  @Post('staff/:id/reset-password')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Reset staff password' })
  async resetPassword(@Param('id') id: string, @Body() body: { password?: string }) {
    return this.authService.resetStaffPassword(id, body?.password);
  }
}

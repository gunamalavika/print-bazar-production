import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { InvoicesService } from './invoices.service';
import { JwtAuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/auth.decorator';
import { JwtPayload } from '../../common/types/roles';

@ApiTags('invoices')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get(':invoiceNumber')
  @ApiOperation({ summary: 'Get official tax invoice details' })
  async getInvoice(@Param('invoiceNumber') invoiceNumber: string, @CurrentUser() user: JwtPayload) {
    return this.invoicesService.getInvoiceByNumber(invoiceNumber, user);
  }

  @Get('order/:orderId')
  @ApiOperation({ summary: 'List tax invoices for an order' })
  async getInvoicesForOrder(@Param('orderId') orderId: string, @CurrentUser() user: JwtPayload) {
    return this.invoicesService.getInvoicesForOrder(orderId, user);
  }
}

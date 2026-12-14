import { ApiTags } from '@nestjs/swagger';
import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ArrayMaxSize, IsArray, IsBoolean, IsDateString, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ALL_STAFF, CurrentUser, JwtUser, Roles, STAFF } from '../common/auth.decorators';
import { WorkOrdersService } from './work-orders.service';

class BookDto {
  @IsInt() carId: number;
  @IsString() @MinLength(5, { message: 'Ақаулықты толығырақ сипаттаңыз (кемінде 5 таңба)' }) @MaxLength(1000) complaint: string;
  @IsDateString({}, { message: 'Уақытты таңдаңыз' }) scheduledAt: string;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsInt({ each: true }) serviceIds?: number[];
}
class AcceptDto {
  @IsInt() mechanicId: number;
  @IsOptional() @IsInt() @Min(1) @Max(6) bay?: number;
}
class UpdateDto {
  @IsOptional() @IsString() @MaxLength(2000) diagnosis?: string;
  @IsOptional() @IsInt() mechanicId?: number;
  @IsOptional() @IsInt() @Min(1) @Max(6) bay?: number;
}
class AddServiceDto { @IsInt() serviceId: number; @IsOptional() @IsInt() @Min(1) quantity?: number }
class AddPartDto { @IsInt() sparePartId: number; @IsOptional() @IsInt() @Min(1) quantity?: number }
class ToggleDto { @IsBoolean() isDone: boolean }
class CancelDto { @IsOptional() @IsString() @MaxLength(300) reason?: string }
class CommentDto { @IsString() @MinLength(2) @MaxLength(500) comment: string }
class RescheduleDto { @IsDateString({}, { message: 'Жаңа уақытты таңдаңыз' }) scheduledAt: string }
class ReviewDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsOptional() @IsString() @MaxLength(1000) text?: string;
}

/**
 * Тапсырыс-нарядтар (жазылу → диагностика → смета → жөндеу → дайын → төлем)
 */
@ApiTags('Тапсырыс-нарядтар')
@Controller('work-orders')
export class WorkOrdersController {
  constructor(private svc: WorkOrdersService) {}

  @Get()
  list(@CurrentUser() u: JwtUser, @Query() q: { status?: string; from?: string; to?: string; clientId?: string }) {
    return this.svc.list(u, q);
  }

  @Get(':id')
  one(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.findOne(u, id);
  }

  /** Диагностикаға онлайн жазылу (клиент немесе қабылдаушы) */
  @Roles('CLIENT', ...STAFF)
  @Post('book')
  book(@CurrentUser() u: JwtUser, @Body() dto: BookDto) {
    return this.svc.book(u, dto);
  }

  /** Механик ұсыныстары (мамандық, көлік түрі, жүктеме) және бос бокстар */
  @Roles(...STAFF)
  @Get(':id/suggestions')
  suggestions(@Param('id', ParseIntPipe) id: number) {
    return this.svc.suggestions(id);
  }

  @Roles(...STAFF)
  @Post(':id/accept')
  accept(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AcceptDto) {
    return this.svc.accept(u, id, dto.mechanicId, dto.bay);
  }

  @Roles(...STAFF)
  @Post(':id/estimate')
  estimate(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.estimate(u, id);
  }

  @Roles(...STAFF)
  @Post(':id/start')
  start(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.start(u, id);
  }

  @Roles(...ALL_STAFF)
  @Post(':id/complete')
  complete(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.complete(u, id);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelDto) {
    return this.svc.cancel(u, id, dto.reason);
  }

  /** Жазылуды басқа уақытқа ауыстыру */
  @Roles('CLIENT', ...STAFF)
  @Post(':id/reschedule')
  reschedule(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: RescheduleDto) {
    return this.svc.reschedule(u, id, dto.scheduledAt);
  }

  /** Сметаны мақұлдау (клиент; қабылдаушы — клиент атынан) */
  @Roles('CLIENT', ...STAFF)
  @Post(':id/approve')
  approve(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number) {
    return this.svc.approve(u, id);
  }

  /** Сметадан бас тарту (клиент) */
  @Roles('CLIENT')
  @Post(':id/reject')
  reject(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CancelDto) {
    return this.svc.reject(u, id, dto.reason);
  }

  /** Пікір қалдыру (клиент, жөндеуден кейін) */
  @Roles('CLIENT')
  @Post(':id/review')
  review(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: ReviewDto) {
    return this.svc.review(u, id, dto.rating, dto.text);
  }

  @Roles(...ALL_STAFF)
  @Post(':id/comment')
  comment(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: CommentDto) {
    return this.svc.comment(u, id, dto.comment);
  }

  @Roles(...ALL_STAFF)
  @Patch(':id')
  update(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateDto) {
    return this.svc.update(u, id, dto);
  }

  @Roles(...STAFF)
  @Post(':id/services')
  addService(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AddServiceDto) {
    return this.svc.addService(u, id, dto.serviceId, dto.quantity ?? 1);
  }

  @Roles(...ALL_STAFF)
  @Patch(':id/services/:itemId')
  toggle(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Param('itemId', ParseIntPipe) itemId: number, @Body() dto: ToggleDto) {
    return this.svc.toggleService(u, id, itemId, dto.isDone);
  }

  @Roles(...STAFF)
  @Delete(':id/services/:itemId')
  removeService(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Param('itemId', ParseIntPipe) itemId: number) {
    return this.svc.removeService(u, id, itemId);
  }

  @Roles(...STAFF)
  @Post(':id/parts')
  addPart(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AddPartDto) {
    return this.svc.addPart(u, id, dto.sparePartId, dto.quantity ?? 1);
  }

  @Roles(...STAFF)
  @Delete(':id/parts/:itemId')
  removePart(@CurrentUser() u: JwtUser, @Param('id', ParseIntPipe) id: number, @Param('itemId', ParseIntPipe) itemId: number) {
    return this.svc.removePart(u, id, itemId);
  }
}

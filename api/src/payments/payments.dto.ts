import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsEmail, IsIn, IsInt, IsObject, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { MAX_AMOUNT, MIN_AMOUNT } from '../common/fees';

const REF = /^[A-Za-z0-9._\-]{1,100}$/;
const REF_MSG = { message: 'reference can only use letters, numbers, dot, dash and underscore (max 100)' };

export class SplitDto {
  @IsString() subaccount: string;
  @IsInt() @Min(1) amount: number;
}

export class CreatePaymentDto {
  @IsInt() @Min(MIN_AMOUNT) @Max(MAX_AMOUNT) amount: number;
  @IsEmail() @MaxLength(254) email: string;
  @IsOptional() @IsIn(['NGN']) currency?: 'NGN';
  @IsOptional() @Matches(REF, REF_MSG) reference?: string;
  @IsOptional() @IsArray() @IsIn(['bank_transfer', 'card'], { each: true }) channels?: string[];
  @IsOptional() @IsString() @MaxLength(500) callback_url?: string;
  @IsOptional() @IsInt() @Min(300) @Max(86_400) expires_in?: number;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => SplitDto) split?: SplitDto[];
  @IsOptional() @IsIn(['platform', 'subaccount']) fee_bearer?: 'platform' | 'subaccount';
  @IsOptional() @IsObject() metadata?: Record<string, unknown>;
}

export class CustomerInputDto {
  @IsEmail() @MaxLength(254) email: string;
  @IsString() @Length(1, 120) name: string;
  @IsOptional() @Matches(/^\d{11}$/, { message: 'bvn must be 11 digits' }) bvn?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
}

export class CreateVirtualAccountDto {
  @IsIn(['static', 'dynamic']) type: 'static' | 'dynamic';
  @ValidateNested() @Type(() => CustomerInputDto) customer: CustomerInputDto;
  @IsOptional() @IsInt() @Min(MIN_AMOUNT) @Max(MAX_AMOUNT) amount?: number;
  @IsOptional() @IsInt() @Min(300) @Max(86_400) expires_in?: number;
  @IsOptional() @Matches(REF, REF_MSG) reference?: string;
  @IsOptional() @IsObject() metadata?: Record<string, unknown>;
}

export class CreateCustomerDto {
  @IsEmail() @MaxLength(254) email: string;
  @IsOptional() @IsString() @Length(1, 120) name?: string;
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
}

export class SimulateCreditDto {
  @IsInt() @Min(1) @Max(MAX_AMOUNT) amount: number;
  @IsOptional() @IsString() @MaxLength(80) sender_name?: string;
  @IsOptional() @IsString() @MaxLength(80) sender_bank?: string;
}

export class CompletePaymentDto {
  @IsIn(['succeeded', 'failed', 'timeout']) outcome: 'succeeded' | 'failed' | 'timeout';
  @IsOptional() @IsIn(['bank_transfer', 'card']) channel?: 'bank_transfer' | 'card';
}

export class ListQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @IsOptional() @IsString() cursor?: string;
  @IsOptional() @IsString() status?: string;
}

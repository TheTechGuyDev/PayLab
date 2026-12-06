import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateNested, IsIn } from 'class-validator';
import { MAX_AMOUNT, MIN_AMOUNT } from '../common/fees';

const REF = /^[A-Za-z0-9._\-]{1,100}$/;
const REF_MSG = { message: 'reference can only use letters, numbers, dot, dash and underscore (max 100)' };

export class CreatePayoutDto {
  @IsInt() @Min(MIN_AMOUNT) @Max(MAX_AMOUNT) amount: number;
  @IsString() @Matches(/^\d{3,6}$/, { message: 'bank_code must be 3 to 6 digits' }) bank_code: string;
  @Matches(/^\d{10}$/, { message: 'account_number must be 10 digits' }) account_number: string;
  @Matches(REF, REF_MSG) reference: string;
  @IsOptional() @IsString() @MaxLength(60) narration?: string;
  @IsOptional() @IsString() @MaxLength(120) account_name?: string;
}

export class BulkPayoutDto {
  @Matches(REF, REF_MSG) reference: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(1000) @ValidateNested({ each: true }) @Type(() => CreatePayoutDto) payouts: CreatePayoutDto[];
}

export class ResolveAccountDto {
  @Matches(/^\d{3,6}$/, { message: 'bank_code must be 3 to 6 digits' }) bank_code: string;
  @Matches(/^\d{10}$/, { message: 'account_number must be 10 digits' }) account_number: string;
}

export class CreateRefundDto {
  @IsString() @Length(1, 100) payment: string;
  @IsOptional() @IsInt() @Min(1) amount?: number;
  @IsOptional() @IsString() @MaxLength(200) reason?: string;
}

export class CreateSubaccountDto {
  @IsString() @Length(2, 120) business_name: string;
  @Matches(/^\d{3,6}$/, { message: 'bank_code must be 3 to 6 digits' }) bank_code: string;
  @Matches(/^\d{10}$/, { message: 'account_number must be 10 digits' }) account_number: string;
}

export class CompletePayoutDto {
  @IsIn(['succeeded', 'failed', 'reversed']) outcome: 'succeeded' | 'failed' | 'reversed';
}

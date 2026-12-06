import { IsEmail, IsIn, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';

export const INDUSTRIES = [
  'ecommerce', 'saas', 'marketplace', 'fintech', 'education', 'logistics', 'ride_hailing', 'events', 'ngo', 'other',
] as const;

export class SignupDto {
  @IsString() @Length(1, 60) first_name: string;
  @IsString() @Length(1, 60) last_name: string;
  @IsString() @Length(2, 120) business_name: string;
  @IsIn(INDUSTRIES) industry: (typeof INDUSTRIES)[number];
  @IsEmail() @MaxLength(254) email: string;
  @IsString() @MinLength(12) @MaxLength(200) password: string;
}

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MaxLength(200) password: string;
}

export class TwoFactorLoginDto {
  @IsString() challenge_token: string;
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' }) code: string;
}

export class TotpCodeDto {
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' }) code: string;
}

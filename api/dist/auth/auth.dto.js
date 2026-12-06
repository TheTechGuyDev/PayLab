"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TotpCodeDto = exports.TwoFactorLoginDto = exports.LoginDto = exports.SignupDto = exports.INDUSTRIES = void 0;
const class_validator_1 = require("class-validator");
exports.INDUSTRIES = [
    'ecommerce', 'saas', 'marketplace', 'fintech', 'education', 'logistics', 'ride_hailing', 'events', 'ngo', 'other',
];
class SignupDto {
    first_name;
    last_name;
    business_name;
    industry;
    email;
    password;
}
exports.SignupDto = SignupDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 60),
    __metadata("design:type", String)
], SignupDto.prototype, "first_name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 60),
    __metadata("design:type", String)
], SignupDto.prototype, "last_name", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(2, 120),
    __metadata("design:type", String)
], SignupDto.prototype, "business_name", void 0);
__decorate([
    (0, class_validator_1.IsIn)(exports.INDUSTRIES),
    __metadata("design:type", Object)
], SignupDto.prototype, "industry", void 0);
__decorate([
    (0, class_validator_1.IsEmail)(),
    (0, class_validator_1.MaxLength)(254),
    __metadata("design:type", String)
], SignupDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(12),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], SignupDto.prototype, "password", void 0);
class LoginDto {
    email;
    password;
}
exports.LoginDto = LoginDto;
__decorate([
    (0, class_validator_1.IsEmail)(),
    __metadata("design:type", String)
], LoginDto.prototype, "email", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], LoginDto.prototype, "password", void 0);
class TwoFactorLoginDto {
    challenge_token;
    code;
}
exports.TwoFactorLoginDto = TwoFactorLoginDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], TwoFactorLoginDto.prototype, "challenge_token", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{6}$/, { message: 'code must be 6 digits' }),
    __metadata("design:type", String)
], TwoFactorLoginDto.prototype, "code", void 0);
class TotpCodeDto {
    code;
}
exports.TotpCodeDto = TotpCodeDto;
__decorate([
    (0, class_validator_1.Matches)(/^\d{6}$/, { message: 'code must be 6 digits' }),
    __metadata("design:type", String)
], TotpCodeDto.prototype, "code", void 0);
//# sourceMappingURL=auth.dto.js.map
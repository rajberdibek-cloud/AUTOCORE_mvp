import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Email дұрыс емес' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Құпиясөз кемінде 6 таңба' })
  password: string;
}

export class RegisterDto extends LoginDto {
  @IsString()
  @MinLength(3, { message: 'Аты-жөні кемінде 3 таңба' })
  @MaxLength(100)
  fullName: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(3) fullName?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MinLength(6, { message: 'Құпиясөз кемінде 6 таңба' }) password?: string;
}

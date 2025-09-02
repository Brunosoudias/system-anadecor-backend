import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { CreateUserDTO } from './dto/create-user.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() body: CreateUserDTO){
    return this.authService.register(body);
  }

  @Post('login')
  login(@Body() body: {email: string, password: string}){
    console.log('Responsata do controler', body);
    
    return this.authService.login(body);
  }
}

import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { Strategy } from "passport-custom";
import { AuthService } from "./auth.service";
import { Request } from "express";

@Injectable()
export class ApiKeyStrategy extends PassportStrategy(Strategy, "api-key") {
  constructor(private authService: AuthService) {
    super();
  }

  async validate(req: Request): Promise<any> {
    const apiKey = req.headers["x-api-key"] as string;

    if (!apiKey) {
      throw new UnauthorizedException("API key is required");
    }

    try {
      const merchant = await this.authService.validateApiKey(apiKey);
      if (!merchant) {
        throw new UnauthorizedException("Invalid API key");
      }
      return merchant;
    } catch (error) {
      throw new UnauthorizedException("Invalid API key");
    }
  }
}

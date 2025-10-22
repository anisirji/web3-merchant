import {
  Controller,
  UseGuards,
  Get,
  Param,
  BadRequestException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiSecurity,
  ApiOperation,
  ApiResponse,
  ApiParam,
} from "@nestjs/swagger";
import { AuthGuard } from "@nestjs/passport";
import { WalletService, Balance } from "./wallet.service";

@ApiTags("wallets")
@ApiSecurity("api-key")
@UseGuards(AuthGuard("api-key"))
@Controller("api/wallets")
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get(":address/balances")
  @ApiOperation({
    summary: "Get wallet balances",
    description: "Returns token balances for a wallet address",
  })
  @ApiParam({ name: "address", description: "Wallet address" })
  @ApiResponse({
    status: 200,
    description: "Wallet balances",
    schema: {
      type: "array",
      items: {
        type: "object",
        properties: {
          symbol: { type: "string" },
          balance: { type: "string" },
          decimals: { type: "number" },
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: "Invalid wallet address" })
  async getBalances(@Param("address") address: string): Promise<Balance[]> {
    const isValid = await this.walletService.validateWalletAddress(address);

    if (!isValid) {
      throw new BadRequestException("Invalid wallet address format");
    }

    return this.walletService.getBalances(address);
  }
}

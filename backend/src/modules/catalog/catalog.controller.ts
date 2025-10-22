import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiSecurity } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CatalogService } from './catalog.service';

@ApiTags('catalog')
@ApiSecurity('api-key')
@UseGuards(AuthGuard('api-key'))
@Controller('api/catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all tokens and pairs',
    description: 'Returns list of supported tokens and trading pairs'
  })
  @ApiResponse({
    status: 200,
    description: 'List of tokens and trading pairs',
    schema: {
      type: 'object',
      properties: {
        tokens: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              symbol: { type: 'string' },
              name: { type: 'string' },
              decimals: { type: 'number' },
              minTrade: { type: 'string' },
              maxTrade: { type: 'string' },
              supportedNetworks: { type: 'array', items: { type: 'string' } }
            }
          }
        },
        pairs: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              baseSymbol: { type: 'string' },
              quoteSymbol: { type: 'string' },
              isActive: { type: 'boolean' }
            }
          }
        }
      }
    }
  })
  async getCatalog() {
    const [tokens, pairs] = await Promise.all([
      this.catalogService.getAllTokens(),
      this.catalogService.getTradingPairs(),
    ]);

    return {
      tokens: tokens.map(token => ({
        symbol: token.symbol,
        name: token.name,
        decimals: token.decimals,
        minTrade: token.minTrade,
        maxTrade: token.maxTrade,
        supportedNetworks: token.networks,
      })),
      pairs: pairs.map(pair => ({
        baseSymbol: pair.baseSymbol,
        quoteSymbol: pair.quoteSymbol,
        isActive: pair.isActive,
      })),
    };
  }

  @Get(':symbol')
  @ApiOperation({
    summary: 'Get token details',
    description: 'Returns detailed information for a specific token'
  })
  @ApiParam({ name: 'symbol', description: 'Token symbol (e.g., ETH, USDC)' })
  @ApiResponse({
    status: 200,
    description: 'Token details',
    schema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        name: { type: 'string' },
        decimals: { type: 'number' },
        minTrade: { type: 'string' },
        maxTrade: { type: 'string' },
        supportedNetworks: { type: 'array', items: { type: 'string' } }
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Token not found' })
  async getTokenDetails(@Param('symbol') symbol: string) {
    const token = await this.catalogService.getTokenBySymbol(symbol);

    return {
      symbol: token.symbol,
      name: token.name,
      decimals: token.decimals,
      minTrade: token.minTrade,
      maxTrade: token.maxTrade,
      supportedNetworks: token.networks,
    };
  }
}
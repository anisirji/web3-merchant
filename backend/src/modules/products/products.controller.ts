import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { ProductsService } from './products.service';

@ApiTags('products')
@Controller('api/v1/products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all products (tokens)' })
  @ApiResponse({ status: 200, description: 'List of products' })
  async getProducts(@Query() query: any) {
    const products = await this.productsService.getProducts(query);
    return {
      success: true,
      data: products,
      meta: {
        pagination: {
          page: query.page || 1,
          limit: query.limit || 20,
          total: products.length,
          totalPages: 1,
        },
      },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get product by ID' })
  @ApiResponse({ status: 200, description: 'Product details' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async getProductById(@Param('id') id: string) {
    const product = await this.productsService.getProductById(id);

    if (!product) {
      return {
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product not found',
        },
      };
    }

    return {
      success: true,
      data: product,
    };
  }

  @Get('slug/:slug')
  @ApiOperation({ summary: 'Get product by slug' })
  @ApiResponse({ status: 200, description: 'Product details' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  async getProductBySlug(@Param('slug') slug: string) {
    const product = await this.productsService.getProductBySlug(slug);

    if (!product) {
      return {
        success: false,
        error: {
          code: 'PRODUCT_NOT_FOUND',
          message: 'Product not found',
        },
      };
    }

    return {
      success: true,
      data: product,
    };
  }
}

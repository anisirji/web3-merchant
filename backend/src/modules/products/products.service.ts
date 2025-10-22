import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  async getProducts(query: any) {
    const {
      search,
      brand,
      category,
      priceMin,
      priceMax,
      minRating,
      tags,
      inStock,
      sort = 'price_asc',
      page = 1,
      limit = 20,
    } = query;

    const where: any = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (brand) {
      where.brand = Array.isArray(brand) ? { in: brand } : brand;
    }

    if (priceMin || priceMax) {
      where.price = {};
      if (priceMin) where.price.gte = parseFloat(priceMin);
      if (priceMax) where.price.lte = parseFloat(priceMax);
    }

    if (minRating) {
      where.rating = { gte: parseFloat(minRating) };
    }

    if (inStock === 'true') {
      where.stock = { gt: 0 };
    }

    const orderBy: any = {};
    switch (sort) {
      case 'price_asc':
        orderBy.price = 'asc';
        break;
      case 'price_desc':
        orderBy.price = 'desc';
        break;
      case 'rating':
        orderBy.rating = 'desc';
        break;
      case 'newest':
        orderBy.createdAt = 'desc';
        break;
      default:
        orderBy.price = 'asc';
    }

    const products = await this.prisma.token.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: parseInt(limit),
    });

    return products;
  }

  async getProductById(id: string) {
    return this.prisma.token.findUnique({
      where: { id },
    });
  }

  async getProductBySlug(slug: string) {
    return this.prisma.token.findUnique({
      where: { slug },
    });
  }

  async getProductBySku(sku: string) {
    return this.prisma.token.findUnique({
      where: { sku },
    });
  }
}

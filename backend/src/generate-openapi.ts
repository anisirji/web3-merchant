import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import * as fs from 'fs';
import * as path from 'path';

async function generateOpenAPISpec() {
  const app = await NestFactory.create(AppModule, { logger: false });

  const config = new DocumentBuilder()
    .setTitle('Crypto Merchant API')
    .setDescription('AP2-compliant crypto merchant API for TermiX integration')
    .setVersion('1.0')
    .addServer('https://api.crypto-merchant.com', 'Production')
    .addServer('http://localhost:3000', 'Development')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'X-API-Key', in: 'header' })
    .addExtension('x-merchant-metadata', {
      merchantId: process.env.MERCHANT_ID || '<MERCHANT_ID>'
    })
    .build();

  const document = SwaggerModule.createDocument(app, config);

  // Add x-merchant-metadata to each path
  Object.keys(document.paths).forEach(path => {
    Object.keys(document.paths[path]).forEach(method => {
      document.paths[path][method]['x-merchant-metadata'] = {
        merchantId: process.env.MERCHANT_ID || '<MERCHANT_ID>',
        scope: 'merchant.tools:*'
      };
    });
  });

  // Write OpenAPI spec to file
  const outputPath = path.join(__dirname, '..', 'openapi.json');
  fs.writeFileSync(outputPath, JSON.stringify(document, null, 2));

  console.log(`OpenAPI specification generated at: ${outputPath}`);
  console.log('Import this file in TermiX to auto-generate tools');

  await app.close();
}

generateOpenAPISpec().catch(console.error);
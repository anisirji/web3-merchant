#!/bin/bash

# List of controllers to update
controllers=(
  "src/modules/order/order.controller.ts"
  "src/modules/ap2/ap2.controller.ts"
  "src/modules/checkout/checkout.controller.ts"
  "src/modules/wallet/wallet.controller.ts"
)

for controller in "${controllers[@]}"; do
  echo "Updating $controller..."

  # Check if UseGuards is already imported
  if ! grep -q "UseGuards" "$controller"; then
    # Add UseGuards to imports
    sed -i '' "s/Controller, /Controller, UseGuards, /g" "$controller"
  fi

  # Check if AuthGuard is already imported
  if ! grep -q "AuthGuard" "$controller"; then
    # Add AuthGuard import
    sed -i '' "/^import.*ApiTags/a\\
import { AuthGuard } from '@nestjs/passport';" "$controller"
  fi

  # Check if ApiSecurity is already imported
  if ! grep -q "ApiSecurity" "$controller"; then
    # Add ApiSecurity to swagger imports
    sed -i '' "s/ApiTags, /ApiTags, ApiSecurity, /g" "$controller"
  fi

  # Add @ApiSecurity and @UseGuards decorators if not present
  if ! grep -q "@ApiSecurity" "$controller"; then
    # Add security decorators before @Controller
    sed -i '' "/@Controller/i\\
@ApiSecurity('api-key')\\
@UseGuards(AuthGuard('api-key'))" "$controller"
  fi
done

echo "All controllers updated!"
import { getUncachableStripeClient } from '../server/stripeClient';

async function seedProducts() {
  console.log('Seeding VenueVue Stripe products...');
  
  const stripe = await getUncachableStripeClient();
  
  const existingProducts = await stripe.products.list({ limit: 100 });
  const existingNames = new Set(existingProducts.data.map(p => p.name));
  
  const productsToCreate = [
    {
      name: 'Profile Boost (5 minutes)',
      description: 'Boost your profile to the top of the venue for 5 minutes. Get more visibility and connections!',
      metadata: {
        type: 'boost',
        duration_minutes: '5',
      },
      priceData: {
        unit_amount: 99,
        currency: 'usd',
        recurring: null,
      },
    },
    {
      name: 'Story Slot Pack (5 stories)',
      description: 'Get 5 story slots to share your moments at venues. Stories are visible for 24 hours.',
      metadata: {
        type: 'story_pack',
        story_count: '5',
      },
      priceData: {
        unit_amount: 299,
        currency: 'usd',
        recurring: null,
      },
    },
    {
      name: 'Venue Basic Subscription',
      description: 'Basic venue subscription: Analytics dashboard, event management, and customer insights.',
      metadata: {
        type: 'venue_subscription',
        tier: 'basic',
      },
      priceData: {
        unit_amount: 2900,
        currency: 'usd',
        recurring: { interval: 'month' as const },
      },
    },
    {
      name: 'Venue Pro Subscription',
      description: 'Pro venue subscription: Everything in Basic plus advanced analytics, priority support, and promotional tools.',
      metadata: {
        type: 'venue_subscription',
        tier: 'pro',
      },
      priceData: {
        unit_amount: 9900,
        currency: 'usd',
        recurring: { interval: 'month' as const },
      },
    },
  ];
  
  for (const productData of productsToCreate) {
    if (existingNames.has(productData.name)) {
      console.log(`Product "${productData.name}" already exists, skipping...`);
      continue;
    }
    
    console.log(`Creating product: ${productData.name}...`);
    
    const product = await stripe.products.create({
      name: productData.name,
      description: productData.description,
      metadata: productData.metadata,
    });
    
    const priceParams: any = {
      product: product.id,
      unit_amount: productData.priceData.unit_amount,
      currency: productData.priceData.currency,
    };
    
    if (productData.priceData.recurring) {
      priceParams.recurring = productData.priceData.recurring;
    }
    
    const price = await stripe.prices.create(priceParams);
    
    console.log(`  Created product: ${product.id}`);
    console.log(`  Created price: ${price.id} ($${productData.priceData.unit_amount / 100}${productData.priceData.recurring ? '/month' : ''})`);
  }
  
  console.log('\nVenueVue products seeded successfully!');
}

seedProducts().catch(console.error);

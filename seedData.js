/* eslint-disable no-console */
;(async () => {
  const { supabase } = await import('./src/supabaseClient.js')

  const categories = ['Smartphones', 'Laptops', 'Audio', 'Gaming', 'Components']
  const brandModels = {
    Apple: ['iPhone 15 Pro', 'MacBook Pro 14', 'AirPods Pro 2', 'Studio Display'],
    Samsung: ['Galaxy S24 Ultra', 'Galaxy Book4 Pro', 'Odyssey G8', 'T7 Shield SSD'],
    Sony: ['WH-1000XM5', 'PlayStation 5 Slim', 'INZONE H9', 'Xperia 1 V'],
    ASUS: ['ROG Zephyrus G16', 'TUF A15', 'Zenbook S 13', 'ROG Ally'],
    Razer: ['Blade 16', 'BlackWidow V4', 'Viper V3 Pro', 'Kiyo Pro Ultra'],
    NVIDIA: ['GeForce RTX 4090', 'RTX 4080 SUPER', 'Shield TV Pro', 'Jetson Orin Nano']
  }

  const imagePool = [
    'https://source.unsplash.com/featured/?vaporwave,tech',
    'https://source.unsplash.com/featured/?minimalist,electronics',
    'https://source.unsplash.com/featured/?gaming,setup',
    'https://source.unsplash.com/featured/?technology,gadget',
    'https://source.unsplash.com/featured/?computer,workstation'
  ]

  const pick = list => list[Math.floor(Math.random() * list.length)]
  const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

  const rows = Array.from({ length: 100 }).map((_, index) => {
    const brand = pick(Object.keys(brandModels))
    const modelName = pick(brandModels[brand])
    const category = pick(categories)
    const quantity = randomInt(1, 20)
    const price = randomInt(50, 3000)
    const imageUrl = `${pick(imagePool)}&sig=${Date.now()}-${index}`

    return {
      title: `${brand} ${modelName}`,
      modelName,
      brand,
      category,
      description: `${brand} ${modelName} in excellent condition with premium performance and modern design.`,
      quantity,
      price,
      weight: `${randomInt(120, 2600)}g`,
      dimensions: `${randomInt(120, 420)} x ${randomInt(60, 260)} x ${randomInt(5, 65)} mm`,
      specs: {
        weight: `${randomInt(120, 2600)}g`,
        dimensions: `${randomInt(120, 420)} x ${randomInt(60, 260)} x ${randomInt(5, 65)} mm`
      },
      sellerName: 'ELEKTRO Demo Store',
      sellerId: 'seed-script',
      buyerId: null,
      isSold: false,
      imageUrl
    }
  })

  const { error } = await supabase.from('products').insert(rows)
  if (error) {
    console.error('Seeding failed:', error)
    process.exit(1)
  }

  console.log(`Seeded ${rows.length} electronics products successfully.`)
  process.exit(0)
})()

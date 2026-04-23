import React, { useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Dropdown,
  Form,
  Image,
  Modal,
  Navbar,
  Row,
  Spinner,
  Toast,
  ToastContainer
} from 'react-bootstrap'
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth'
import { auth } from './firebase'
import { supabase } from './supabaseClient'
import './App.css'

const defaultSellForm = {
  modelName: '',
  brand: '',
  weight: '',
  dimensions: '',
  category: 'Smartphones',
  quantity: 1,
  price: '',
  description: ''
}

const defaultPaymentForm = {
  cardNumber: '',
  expiry: '',
  cvv: ''
}

const electronicsCategories = [
  'All',
  'Smartphones',
  'Laptops',
  'Audio',
  'Gaming',
  'Components',
  'Accessories'
]

const seedCategories = ['Smartphones', 'Laptops', 'Audio', 'Gaming', 'Components']
const seedBrandModels = {
  Apple: ['iPhone 15 Pro', 'MacBook Pro 14', 'AirPods Max', 'iPad Pro M4'],
  Samsung: ['Galaxy S24 Ultra', 'Galaxy Book4 Pro', 'Odyssey G9', 'Buds2 Pro'],
  Sony: ['WH-1000XM5', 'INZONE H9', 'Xperia 1 V', 'PlayStation 5 Slim'],
  ASUS: ['ROG Zephyrus G16', 'Zenbook S 13', 'TUF A15', 'ROG Ally'],
  Razer: ['Blade 16', 'BlackShark V2 Pro', 'Viper V3 Pro', 'Hammerhead Pro'],
  NVIDIA: ['RTX 4090 Founders', 'RTX 4080 SUPER', 'Shield TV Pro', 'Jetson Orin Nano']
}
const seedImageKeywords = [
  'technology,gadget,modern',
  'minimalist,electronics,workspace',
  'gaming,setup,neon',
  'laptop,ultrabook,premium',
  'audio,headphones,studio'
]

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [products, setProducts] = useState([])
  const [myListings, setMyListings] = useState([])
  const [wishlistItems, setWishlistItems] = useState([])
  const [wishlistIds, setWishlistIds] = useState(new Set())
  const [cartItems, setCartItems] = useState([])
  const [profileForm, setProfileForm] = useState({ address: '', city: '', phone: '' })
  const [spendTotal, setSpendTotal] = useState(0)
  const [activeView, setActiveView] = useState('marketplace')
  const [activeCategory, setActiveCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [showSellModal, setShowSellModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [sellForm, setSellForm] = useState(defaultSellForm)
  const [paymentForm, setPaymentForm] = useState(defaultPaymentForm)
  const [imageFile, setImageFile] = useState(null)
  const [buyingId, setBuyingId] = useState('')
  const [isSavingProduct, setIsSavingProduct] = useState(false)
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [isSeedingDb, setIsSeedingDb] = useState(false)
  const [toastState, setToastState] = useState({
    show: false,
    message: '',
    variant: 'success'
  })

  const sellerName = useMemo(() => user?.displayName || 'Anonymous Seller', [user])
  const username = useMemo(() => (user?.displayName || '').trim().toLowerCase(), [user])
  const formatInr = value =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(
      Number(value || 0)
    )

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
    [cartItems]
  )

  const cartSubtotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) => sum + Number(item.quantity || 0) * Number(item.product?.price || 0),
        0
      ),
    [cartItems]
  )

  const filteredProducts = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase()
    return products.filter(product => {
      const matchesCategory =
        activeCategory === 'All' ||
        (product.category || '').toLowerCase() === activeCategory.toLowerCase()
      if (!matchesCategory) {
        return false
      }
      if (!normalizedSearch) {
        return true
      }

      const searchable = `${product.title || ''} ${product.modelName || ''} ${
        product.description || ''
      }`.toLowerCase()
      return searchable.includes(normalizedSearch)
    })
  }, [products, activeCategory, searchQuery])

  const showToast = (message, variant = 'success') => {
    setToastState({ show: true, message, variant })
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, currentUser => {
      setUser(currentUser)
      setAuthLoading(false)
      if (!currentUser) {
        setProducts([])
        setMyListings([])
        setWishlistItems([])
        setWishlistIds(new Set())
        setCartItems([])
        setSpendTotal(0)
      }
    })
    return () => unsubscribe()
  }, [])

  const fetchMarketplaceProducts = async () => {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('isSold', false)
      .order('id', { ascending: false })

    if (error) {
      showToast('Unable to load products.', 'danger')
      return
    }
    setProducts(data || [])
  }

  const fetchProfileData = async currentUserId => {
    const [listingsRes, purchasesRes, profileRes] = await Promise.all([
      supabase
        .from('products')
        .select('*')
        .eq('sellerId', currentUserId)
        .eq('isSold', false)
        .order('id', { ascending: false }),
      supabase.from('products').select('price').eq('buyerId', currentUserId).eq('isSold', true),
      supabase
        .from('profiles')
        .select('address, city, phone')
        .eq('id', currentUserId)
        .maybeSingle()
    ])

    if (!listingsRes.error) {
      setMyListings(listingsRes.data || [])
    }

    if (!purchasesRes.error) {
      const total = (purchasesRes.data || []).reduce(
        (sum, item) => sum + Number(item.price || 0),
        0
      )
      setSpendTotal(total)
    }

    if (!profileRes.error && profileRes.data) {
      setProfileForm({
        address: profileRes.data.address || '',
        city: profileRes.data.city || '',
        phone: profileRes.data.phone || ''
      })
    }
  }

  const fetchWishlist = async currentUserId => {
    const { data: wishlistRows, error: wishlistError } = await supabase
      .from('wishlist')
      .select('productId')
      .eq('userId', currentUserId)

    if (wishlistError) {
      return
    }

    const ids = (wishlistRows || []).map(row => row.productId).filter(Boolean)
    setWishlistIds(new Set(ids))

    if (!ids.length) {
      setWishlistItems([])
      return
    }

    const { data: items, error: itemsError } = await supabase
      .from('products')
      .select('*')
      .in('id', ids)
      .order('id', { ascending: false })

    if (!itemsError) {
      setWishlistItems(items || [])
    }
  }

  const fetchCart = async currentUserId => {
    const { data: cartRows, error } = await supabase
      .from('cart')
      .select('*')
      .eq('userId', currentUserId)

    if (error) {
      return
    }

    if (!cartRows?.length) {
      setCartItems([])
      return
    }

    const productIds = cartRows.map(row => row.productId).filter(Boolean)
    const { data: productRows } = await supabase.from('products').select('*').in('id', productIds)
    const productMap = new Map((productRows || []).map(product => [product.id, product]))

    const hydrated = cartRows
      .map(row => ({
        ...row,
        product: productMap.get(row.productId)
      }))
      .filter(row => row.product)

    setCartItems(hydrated)
  }

  useEffect(() => {
    if (!user) {
      return
    }
    fetchMarketplaceProducts()
    fetchProfileData(user.uid)
    fetchWishlist(user.uid)
    fetchCart(user.uid)
  }, [user])

  const refreshAllData = async () => {
    if (!user) {
      return
    }
    await Promise.all([
      fetchMarketplaceProducts(),
      fetchProfileData(user.uid),
      fetchWishlist(user.uid),
      fetchCart(user.uid)
    ])
  }

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider()
      await signInWithPopup(auth, provider)
    } catch (error) {
      showToast('Google sign-in failed. Please try again.', 'danger')
    }
  }

  const handleLogout = async () => {
    await signOut(auth)
    setActiveView('marketplace')
  }

  const handleSellChange = event => {
    const { name, value } = event.target
    setSellForm(current => ({ ...current, [name]: value }))
  }

  const openProductDetails = product => {
    setSelectedProduct(product)
  }

  const closeProductDetails = () => {
    setSelectedProduct(null)
  }

  const handleProfileChange = event => {
    const { name, value } = event.target
    setProfileForm(current => ({ ...current, [name]: value }))
  }

  const handlePaymentChange = event => {
    const { name, value } = event.target
    setPaymentForm(current => ({ ...current, [name]: value }))
  }

  const saveProfile = async event => {
    event.preventDefault()
    if (!user) {
      return
    }
    setIsSavingProfile(true)
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.uid,
          email: user.email,
          address: profileForm.address,
          city: profileForm.city,
          phone: profileForm.phone
        },
        { onConflict: 'id' }
      )
      if (error) {
        console.error('profiles upsert failed:', error)
        showToast('Unable to save profile details.', 'danger')
        return
      }
      showToast('Profile updated.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  const uploadProductImage = async file => {
    if (!file) {
      return 'https://picsum.photos/1200/900'
    }

    const extension = file.name.split('.').pop() || 'png'
    const filePath = `${Date.now()}-${user?.uid || 'guest'}.${extension}`
    const { error: uploadError } = await supabase.storage
      .from('product-images')
      .upload(filePath, file, { upsert: false })

    if (uploadError) {
      throw new Error('Image upload failed')
    }

    return supabase.storage.from('product-images').getPublicUrl(filePath).data.publicUrl
  }

  const seedMarketplace = async () => {
    if (!user) {
      return
    }
    setIsSeedingDb(true)
    try {
      const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
      const pick = list => list[Math.floor(Math.random() * list.length)]
      const brands = Object.keys(seedBrandModels)

      const seedArray = Array.from({ length: 100 }).map((_, index) => {
        const brand = pick(brands)
        const modelName = pick(seedBrandModels[brand])
        const category = pick(seedCategories)
        const weight = `${randomInt(120, 2600)}g`
        const dimensions = `${randomInt(120, 420)} x ${randomInt(60, 260)} x ${randomInt(5, 65)} mm`
        const imageUrl = `https://source.unsplash.com/featured/?${pick(
          seedImageKeywords
        )}&sig=${Date.now()}-${index}`

        return {
          title: modelName,
          modelName,
          brand,
          category,
          quantity: randomInt(1, 20),
          price: randomInt(50, 3000),
          description: `${brand} ${modelName} in premium condition with next-gen performance and sleek industrial design.`,
          weight,
          dimensions,
          specs: {
            weight,
            dimensions
          },
          sellerName: user.displayName || 'admin',
          sellerId: user.uid,
          buyerId: null,
          isSold: false,
          imageUrl
        }
      })

      const { error } = await supabase.from('products').insert(seedArray)
      if (error) {
        console.error('seedMarketplace failed:', error)
        showToast('Seed failed. Check console for details.', 'danger')
        return
      }

      await refreshAllData()
      showToast('Seeded 100 electronics products.')
    } finally {
      setIsSeedingDb(false)
    }
  }

  const handleCreateProduct = async event => {
    event.preventDefault()
    const modelName = sellForm.modelName.trim()
    const brand = sellForm.brand.trim()
    const weight = sellForm.weight.trim()
    const dimensions = sellForm.dimensions.trim()
    const category = sellForm.category
    const quantity = Number(sellForm.quantity || 1)
    const description = sellForm.description.trim()
    const price = Number(sellForm.price)

    if (
      !modelName ||
      !brand ||
      !category ||
      !description ||
      Number.isNaN(price) ||
      price <= 0 ||
      Number.isNaN(quantity) ||
      quantity < 1 ||
      !user
    ) {
      return
    }

    setIsSavingProduct(true)
    try {
      const imageUrl = await uploadProductImage(imageFile)
      const { error } = await supabase.from('products').insert([
        {
          title: modelName,
          modelName,
          brand,
          weight,
          dimensions,
          specs: {
            weight,
            dimensions
          },
          category,
          quantity,
          price,
          description,
          sellerName,
          sellerId: user.uid,
          buyerId: null,
          isSold: false,
          imageUrl
        }
      ])
      if (error) {
        showToast('Could not add product. Please retry.', 'danger')
        return
      }

      setSellForm(defaultSellForm)
      setImageFile(null)
      setShowSellModal(false)
      await refreshAllData()
      showToast('Listing posted successfully!')
    } catch (error) {
      showToast('Image upload failed. Please try a different file.', 'danger')
    } finally {
      setIsSavingProduct(false)
    }
  }

  const purchaseProductUnits = async (product, units) => {
    if (!user || !auth.currentUser?.uid) {
      return false
    }
    const buyerUid = auth.currentUser.uid
    const currentQty = Number(product.quantity || 0)
    if (currentQty < 1) {
      return false
    }
    const actualUnits = Math.min(Number(units || 1), currentQty)
    const nextQuantity = Math.max(currentQty - actualUnits, 0)
    const shouldMarkSold = nextQuantity === 0

    const { error } = await supabase
      .from('products')
      .update({ quantity: nextQuantity, isSold: shouldMarkSold, buyerId: buyerUid })
      .eq('id', product.id)

    return !error
  }

  const handleBuyNow = async product => {
    setBuyingId(product.id)
    try {
      const success = await purchaseProductUnits(product, 1)
      if (!success) {
        showToast('Payment failed. Please try again.', 'danger')
        return
      }
      await refreshAllData()
      showToast('Purchase complete.')
    } finally {
      setBuyingId('')
    }
  }

  const addToWishlist = async product => {
    if (!user) {
      return
    }
    if (wishlistIds.has(product.id)) {
      showToast('Already in wishlist.', 'warning')
      return
    }

    const { error } = await supabase.from('wishlist').insert({
      userId: user.uid,
      productId: product.id
    })

    if (error) {
      showToast('Could not add to wishlist.', 'danger')
      return
    }

    await fetchWishlist(user.uid)
    showToast('Added to wishlist.')
  }

  const addToCart = async product => {
    if (!user) {
      return
    }

    const existing = cartItems.find(item => item.productId === product.id)
    if (existing) {
      const nextQty = Number(existing.quantity || 0) + 1
      const { error } = await supabase.from('cart').update({ quantity: nextQty }).eq('id', existing.id)
      if (error) {
        showToast('Could not update cart.', 'danger')
        return
      }
    } else {
      const { error } = await supabase.from('cart').insert({
        userId: user.uid,
        productId: product.id,
        quantity: 1
      })
      if (error) {
        showToast('Could not add to cart.', 'danger')
        return
      }
    }

    await fetchCart(user.uid)
    showToast('Added to cart.')
  }

  const updateCartQuantity = async (cartId, nextQty) => {
    if (!user) {
      return
    }
    if (nextQty <= 0) {
      await removeCartItem(cartId)
      return
    }

    const { error } = await supabase.from('cart').update({ quantity: nextQty }).eq('id', cartId)
    if (error) {
      showToast('Could not update cart quantity.', 'danger')
      return
    }
    await fetchCart(user.uid)
  }

  const removeCartItem = async cartId => {
    if (!user) {
      return
    }
    const { error } = await supabase.from('cart').delete().eq('id', cartId)
    if (error) {
      showToast('Could not remove item.', 'danger')
      return
    }
    await fetchCart(user.uid)
  }

  const handleCheckout = async event => {
    event.preventDefault()
    if (!user || !cartItems.length) {
      return
    }
    setIsProcessingPayment(true)
    await new Promise(resolve => setTimeout(resolve, 3000))

    for (const cartItem of cartItems) {
      // Sequential purchase to keep stock updates deterministic.
      // eslint-disable-next-line no-await-in-loop
      await purchaseProductUnits(cartItem.product, cartItem.quantity)
    }

    await supabase.from('cart').delete().eq('userId', user.uid)
    setIsProcessingPayment(false)
    setShowPaymentModal(false)
    setPaymentForm(defaultPaymentForm)
    setActiveView('success')
    await refreshAllData()
    showToast('Payment successful. Order confirmed!')
  }

  const handleDelete = async product => {
    if (!user || product.sellerId !== user.uid) {
      return
    }

    const { error } = await supabase.from('products').delete().eq('id', product.id)
    if (error) {
      showToast('Unable to delete listing.', 'danger')
      return
    }

    await refreshAllData()
    showToast('Listing deleted.')
  }

  if (authLoading) {
    return (
      <Container fluid className="min-vh-100 d-flex align-items-center justify-content-center chroma-bg">
        <Spinner animation="border" className="text-neon" />
      </Container>
    )
  }

  if (!user) {
    return (
      <Container fluid className="min-vh-100 d-flex align-items-center justify-content-center chroma-bg">
        <Card className="welcome-panel border-0">
          <Card.Body className="p-5 text-center">
            <p className="neon-label mb-3">ELEKTRO ELECTRONICS</p>
            <h1 className="display-5 fw-bold text-white mb-3">Premium tech marketplace.</h1>
            <p className="text-secondary mb-4">
              Shop, list, and discover high-end electronics with a frictionless experience.
            </p>
            <Button className="neon-btn px-4 py-2" onClick={handleGoogleLogin}>
              Sign in with Google
            </Button>
          </Card.Body>
        </Card>
      </Container>
    )
  }

  return (
    <div className="chroma-bg min-vh-100 text-white">
      <div className="bg-overlay" />
      <Navbar expand="lg" className="chroma-nav py-3 sticky-top">
        <Container className="gap-3">
          <Navbar.Brand
            className="text-white fw-bold home-brand"
            onClick={() => setActiveView('marketplace')}
            role="button"
          >
            ELEKTRO STORE
          </Navbar.Brand>
          <Form.Control
            className="search-input flex-grow-1"
            placeholder="Search products, model names, or descriptions..."
            value={searchQuery}
            onChange={event => setSearchQuery(event.target.value)}
          />
          <Button className="neon-btn" onClick={() => setShowSellModal(true)}>
            Post Product
          </Button>
          {username === 'admin' && (
            <Button className="cart-add-btn" onClick={seedMarketplace} disabled={isSeedingDb}>
              {isSeedingDb ? 'Seeding...' : 'Seed DB'}
            </Button>
          )}
          <Button className="cart-icon-btn" onClick={() => setActiveView('cart')}>
            🛒
            {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
          </Button>
          <Dropdown align="end">
            <Dropdown.Toggle
              variant="dark"
              className="d-flex align-items-center gap-2 border-0 profile-toggle"
            >
              <Image
                src={user.photoURL || 'https://picsum.photos/80'}
                roundedCircle
                width={34}
                height={34}
                alt={sellerName}
              />
              <span className="text-white">{sellerName}</span>
            </Dropdown.Toggle>
            <Dropdown.Menu>
              <Dropdown.Item onClick={() => setActiveView('profile')}>Profile</Dropdown.Item>
              <Dropdown.Item onClick={() => setActiveView('wishlist')}>Wishlist</Dropdown.Item>
              <Dropdown.Item onClick={() => setActiveView('listings')}>My Listings</Dropdown.Item>
              <Dropdown.Item onClick={() => setActiveView('addresses')}>Addresses</Dropdown.Item>
              <Dropdown.Item onClick={() => setActiveView('cart')}>Cart</Dropdown.Item>
              <Dropdown.Divider />
              <Dropdown.Item onClick={handleLogout}>Logout</Dropdown.Item>
            </Dropdown.Menu>
          </Dropdown>
        </Container>
      </Navbar>

      <Container className="py-3">
        <div className="category-filter-bar">
          {electronicsCategories.map(category => (
            <Button
              key={category}
              variant="outline-light"
              className={`category-pill ${activeCategory === category ? 'active' : ''}`}
              onClick={() => {
                setActiveCategory(category)
                setActiveView('marketplace')
              }}
            >
              {category}
            </Button>
          ))}
        </div>
      </Container>

      <Container className="pb-5">
        <div key={`${activeView}-${activeCategory}`} className="view-transition">
          {activeView === 'marketplace' && (
            <>
              {filteredProducts.length === 0 ? (
                <Alert variant="dark" className="view-panel text-white">
                  No matching products found.
                </Alert>
              ) : (
                <Row className="g-4">
                  {filteredProducts.map(product => (
                    <Col xs={12} md={6} lg={4} key={product.id}>
                      <Card className="chroma-card h-100 product-clickable" onClick={() => openProductDetails(product)}>
                        <div className="chroma-image-wrap">
                          <Card.Img src={product.imageUrl} alt={product.title} />
                        </div>
                        <Card.Body className="d-flex flex-column">
                          <div className="d-flex justify-content-between align-items-center mb-2">
                            <span className="category-badge">{product.category || 'Electronics'}</span>
                            <span className="qty-text">{`Qty: ${Number(product.quantity || 0)}`}</span>
                          </div>
                          <Card.Title className="text-white fs-5 mb-1">
                            {product.modelName || product.title}
                          </Card.Title>
                          <Card.Text className="text-secondary mb-3">{product.description}</Card.Text>
                          <div className="fw-bold fs-5 text-neon mb-1">{formatInr(product.price)}</div>
                          <div className="text-secondary small mb-3">Seller: {product.sellerName}</div>
                          <div className="mt-auto d-flex gap-2">
                            <Button
                              className="wishlist-btn"
                              onClick={event => {
                                event.stopPropagation()
                                addToWishlist(product)
                              }}
                              disabled={wishlistIds.has(product.id)}
                              title="Add to Wishlist"
                            >
                              {wishlistIds.has(product.id) ? '♥' : '♡'}
                            </Button>
                            <Button
                              className="cart-add-btn"
                              onClick={event => {
                                event.stopPropagation()
                                addToCart(product)
                              }}
                            >
                              Add to Cart
                            </Button>
                            <Button
                              className="neon-btn w-100"
                              onClick={event => {
                                event.stopPropagation()
                                handleBuyNow(product)
                              }}
                              disabled={buyingId === product.id || Number(product.quantity || 0) < 1}
                            >
                              {buyingId === product.id ? (
                                <>
                                  <Spinner as="span" size="sm" className="me-2" animation="border" />
                                  Processing...
                                </>
                              ) : (
                                'Buy Now'
                              )}
                            </Button>
                            {product.sellerId === user.uid && (
                              <Button
                                variant="outline-light"
                                onClick={event => {
                                  event.stopPropagation()
                                  handleDelete(product)
                                }}
                              >
                                Delete
                              </Button>
                            )}
                          </div>
                        </Card.Body>
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}
            </>
          )}

          {activeView === 'cart' && (
            <Card className="view-panel border-0 text-white p-4">
              <h3 className="fw-bold mb-4">Cart</h3>
              {cartItems.length === 0 ? (
                <p className="text-secondary mb-0">Your cart is empty.</p>
              ) : (
                <>
                  <div className="d-flex flex-column gap-3 mb-4">
                    {cartItems.map(item => (
                      <Card key={item.id} className="chroma-card border-0 p-3">
                        <div className="d-flex justify-content-between align-items-center gap-3 flex-wrap">
                          <div>
                            <h6 className="text-white mb-1">{item.product.modelName || item.product.title}</h6>
                            <p className="text-secondary mb-0">{formatInr(item.product.price)} each</p>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            <Button
                              variant="outline-light"
                              onClick={() => updateCartQuantity(item.id, Number(item.quantity) - 1)}
                            >
                              -
                            </Button>
                            <span className="qty-text px-2">{item.quantity}</span>
                            <Button
                              variant="outline-light"
                              onClick={() => updateCartQuantity(item.id, Number(item.quantity) + 1)}
                            >
                              +
                            </Button>
                            <Button variant="outline-danger" onClick={() => removeCartItem(item.id)}>
                              Remove
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <div>
                      <div className="text-secondary">Subtotal</div>
                      <div className="text-neon fw-bold fs-4">{formatInr(cartSubtotal)}</div>
                    </div>
                    <Button className="neon-btn" onClick={() => setShowPaymentModal(true)}>
                      Proceed to Checkout
                    </Button>
                  </div>
                </>
              )}
            </Card>
          )}

          {activeView === 'success' && (
            <Card className="view-panel border-0 text-white p-5 text-center">
              <div className="success-check mb-3">✓</div>
              <h2 className="fw-bold mb-2">Payment Successful</h2>
              <p className="text-secondary mb-4">Your ELEKTRO order has been placed successfully.</p>
              <Button className="neon-btn" onClick={() => setActiveView('marketplace')}>
                Continue Shopping
              </Button>
            </Card>
          )}

          {activeView === 'profile' && (
            <Card className="view-panel border-0 text-white p-4">
              <h3 className="fw-bold mb-3">Profile</h3>
              <p className="text-secondary mb-4">Manage your account information and contact details.</p>
              <Form onSubmit={saveProfile}>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Label>Address</Form.Label>
                    <Form.Control
                      name="address"
                      className="chroma-input"
                      value={profileForm.address}
                      onChange={handleProfileChange}
                    />
                  </Col>
                  <Col md={3}>
                    <Form.Label>City</Form.Label>
                    <Form.Control
                      name="city"
                      className="chroma-input"
                      value={profileForm.city}
                      onChange={handleProfileChange}
                    />
                  </Col>
                  <Col md={3}>
                    <Form.Label>Phone</Form.Label>
                    <Form.Control
                      name="phone"
                      className="chroma-input"
                      value={profileForm.phone}
                      onChange={handleProfileChange}
                    />
                  </Col>
                </Row>
                <div className="d-flex justify-content-between align-items-center mt-4">
                  <div>
                    <div className="text-secondary small">Total Spends</div>
                    <div className="text-neon fw-bold fs-4">{formatInr(spendTotal)}</div>
                  </div>
                  <Button type="submit" className="neon-btn" disabled={isSavingProfile}>
                    {isSavingProfile ? 'Saving...' : 'Save Profile'}
                  </Button>
                </div>
              </Form>
            </Card>
          )}

          {activeView === 'wishlist' && (
            <Card className="view-panel border-0 text-white p-4">
              <h3 className="fw-bold mb-4">Wishlist</h3>
              {wishlistItems.length === 0 ? (
                <p className="text-secondary mb-0">Your wishlist is empty.</p>
              ) : (
                <Row className="g-3">
                  {wishlistItems.map(item => (
                    <Col md={6} key={item.id}>
                      <Card className="chroma-card p-3 h-100 product-clickable" onClick={() => openProductDetails(item)}>
                        <h6 className="mb-1">{item.modelName || item.title}</h6>
                        <p className="text-secondary mb-2">{item.description}</p>
                        <div className="text-neon fw-bold">{formatInr(item.price)}</div>
                      </Card>
                    </Col>
                  ))}
                </Row>
              )}
            </Card>
          )}

          {activeView === 'listings' && (
            <Card className="view-panel border-0 text-white p-4">
              <h3 className="fw-bold mb-4">My Listings</h3>
              {myListings.length === 0 ? (
                <p className="text-secondary mb-0">No active listings yet.</p>
              ) : (
                <div className="d-flex flex-column gap-3">
                  {myListings.map(item => (
                    <Card key={item.id} className="chroma-card border-0 p-3">
                      <div className="d-flex justify-content-between align-items-center gap-3">
                        <div>
                          <h6 className="text-white mb-1">{item.modelName || item.title}</h6>
                          <p className="text-secondary mb-0">{item.description}</p>
                        </div>
                        <div className="text-neon fw-bold">{formatInr(item.price)}</div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </Card>
          )}

          {activeView === 'addresses' && (
            <Card className="view-panel border-0 text-white p-4">
              <h3 className="fw-bold mb-3">Addresses</h3>
              <p className="text-secondary mb-0">
                Shipping address: {profileForm.address || 'Not set'}, {profileForm.city || 'No city'} (
                {profileForm.phone || 'No phone'})
              </p>
            </Card>
          )}
        </div>
      </Container>

      {selectedProduct && (
        <div className="detail-overlay fade-in-overlay">
          <div className="detail-overlay-backdrop" onClick={closeProductDetails} />
          <div className="detail-overlay-panel">
            <Button className="detail-close-btn" onClick={closeProductDetails}>
              Close
            </Button>
            <Card className="view-panel border-0 text-white p-4 product-detail-view">
              <Row className="g-4 align-items-start">
                <Col lg={6}>
                  <div className="product-detail-image-wrap">
                    <img
                      src={selectedProduct.imageUrl}
                      alt={selectedProduct.modelName || selectedProduct.title}
                      className="product-detail-image"
                    />
                  </div>
                </Col>
                <Col lg={6}>
                  <p className="neon-label mb-2">
                    {selectedProduct.category || 'Electronics'} / {selectedProduct.brand || 'Generic'} /{' '}
                    {selectedProduct.modelName || selectedProduct.title}
                  </p>
                  <h2 className="fw-bold mb-3">{selectedProduct.modelName || selectedProduct.title}</h2>
                  <p className="text-secondary mb-3">{selectedProduct.description}</p>
                  <div className="text-neon fw-bold fs-3 mb-3">{formatInr(selectedProduct.price)}</div>
                  <div className="spec-grid mb-4">
                    <div className="spec-cell">
                      <span className="spec-label">Weight</span>
                      <span className="spec-value">
                        {selectedProduct.specs?.weight || selectedProduct.weight || 'Not provided'}
                      </span>
                    </div>
                    <div className="spec-cell">
                      <span className="spec-label">Dimensions</span>
                      <span className="spec-value">
                        {selectedProduct.specs?.dimensions ||
                          selectedProduct.dimensions ||
                          'Not provided'}
                      </span>
                    </div>
                    <div className="spec-cell">
                      <span className="spec-label">Quantity Available</span>
                      <span className="spec-value">{Number(selectedProduct.quantity || 0)}</span>
                    </div>
                  </div>
                  <div className="d-flex gap-2 flex-wrap">
                    <Button
                      className="cart-add-btn"
                      onClick={() => addToCart(selectedProduct)}
                      disabled={Number(selectedProduct.quantity || 0) < 1}
                    >
                      Add to Cart
                    </Button>
                    <Button
                      className="wishlist-btn"
                      onClick={() => addToWishlist(selectedProduct)}
                      disabled={wishlistIds.has(selectedProduct.id)}
                    >
                      {wishlistIds.has(selectedProduct.id) ? 'Wishlisted' : 'Wishlist'}
                    </Button>
                    <Button
                      className="neon-btn"
                      onClick={() => handleBuyNow(selectedProduct)}
                      disabled={Number(selectedProduct.quantity || 0) < 1}
                    >
                      Buy Now
                    </Button>
                  </div>
                </Col>
              </Row>
            </Card>
          </div>
        </div>
      )}

      <Modal show={showSellModal} onHide={() => setShowSellModal(false)} centered>
        <Modal.Header closeButton className="bg-dark text-white border-0">
          <Modal.Title>Create New Listing</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateProduct}>
          <Modal.Body className="bg-dark text-white">
            <Form.Group className="mb-3">
              <Form.Label>Category</Form.Label>
              <Form.Select
                name="category"
                className="chroma-input"
                value={sellForm.category}
                onChange={handleSellChange}
              >
                {electronicsCategories
                  .filter(category => category !== 'All')
                  .map(category => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
              </Form.Select>
            </Form.Group>
            <Form.Group className="mb-3">
              <Form.Label>Brand</Form.Label>
              <Form.Control
                name="brand"
                className="chroma-input"
                value={sellForm.brand}
                onChange={handleSellChange}
                placeholder="e.g. Apple, Sony, Asus"
                required
              />
            </Form.Group>
            <Row className="g-3">
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Weight</Form.Label>
                  <Form.Control
                    name="weight"
                    className="chroma-input"
                    value={sellForm.weight}
                    onChange={handleSellChange}
                    placeholder="e.g. 188g"
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Dimensions</Form.Label>
                  <Form.Control
                    name="dimensions"
                    className="chroma-input"
                    value={sellForm.dimensions}
                    onChange={handleSellChange}
                    placeholder="e.g. 146.7 x 71.5 x 7.4 mm"
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Model Name</Form.Label>
              <Form.Control
                name="modelName"
                className="chroma-input"
                value={sellForm.modelName}
                onChange={handleSellChange}
                placeholder="e.g. iPhone 15 Pro Max"
                required
              />
            </Form.Group>
            <Row className="g-3">
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Quantity</Form.Label>
                  <Form.Control
                    name="quantity"
                    className="chroma-input"
                    type="number"
                    min="1"
                    value={sellForm.quantity}
                    onChange={handleSellChange}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3">
                  <Form.Label>Price (INR)</Form.Label>
                  <Form.Control
                    name="price"
                    className="chroma-input"
                    type="number"
                    min="0"
                    step="0.01"
                    value={sellForm.price}
                    onChange={handleSellChange}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3">
              <Form.Label>Description</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                className="chroma-input"
                value={sellForm.description}
                onChange={handleSellChange}
                required
              />
            </Form.Group>
            <Form.Group>
              <Form.Label>Upload product image</Form.Label>
              <Form.Control
                className="chroma-input"
                type="file"
                accept="image/*"
                onChange={event => setImageFile(event.target.files?.[0] || null)}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer className="bg-dark border-0">
            <Button variant="outline-light" onClick={() => setShowSellModal(false)}>
              Cancel
            </Button>
            <Button type="submit" className="neon-btn" disabled={isSavingProduct}>
              {isSavingProduct ? 'Posting...' : 'Post Listing'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={showPaymentModal} onHide={() => !isProcessingPayment && setShowPaymentModal(false)} centered>
        <Modal.Header closeButton={!isProcessingPayment} className="bg-dark text-white border-0">
          <Modal.Title>Secure Payment</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCheckout}>
          <Modal.Body className="bg-dark text-white">
            {isProcessingPayment ? (
              <div className="payment-processing text-center py-4">
                <Spinner animation="border" className="payment-spinner mb-3" />
                <p className="mb-0">Processing your payment...</p>
              </div>
            ) : (
              <>
                <Form.Group className="mb-3">
                  <Form.Label>Card Number</Form.Label>
                  <Form.Control
                    name="cardNumber"
                    className="chroma-input"
                    value={paymentForm.cardNumber}
                    onChange={handlePaymentChange}
                    placeholder="4242 4242 4242 4242"
                    required
                  />
                </Form.Group>
                <Row className="g-3">
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label>Expiry</Form.Label>
                      <Form.Control
                        name="expiry"
                        className="chroma-input"
                        value={paymentForm.expiry}
                        onChange={handlePaymentChange}
                        placeholder="MM/YY"
                        required
                      />
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group>
                      <Form.Label>CVV</Form.Label>
                      <Form.Control
                        name="cvv"
                        className="chroma-input"
                        value={paymentForm.cvv}
                        onChange={handlePaymentChange}
                        placeholder="123"
                        required
                      />
                    </Form.Group>
                  </Col>
                </Row>
              </>
            )}
          </Modal.Body>
          {!isProcessingPayment && (
            <Modal.Footer className="bg-dark border-0">
              <Button variant="outline-light" onClick={() => setShowPaymentModal(false)}>
                Cancel
              </Button>
              <Button type="submit" className="neon-btn">
                Pay Now
              </Button>
            </Modal.Footer>
          )}
        </Form>
      </Modal>

      <ToastContainer position="bottom-end" className="p-3">
        <Toast
          show={toastState.show}
          onClose={() => setToastState(current => ({ ...current, show: false }))}
          autohide
          delay={3000}
          bg={toastState.variant}
        >
          <Toast.Body className="text-white">{toastState.message}</Toast.Body>
        </Toast>
      </ToastContainer>
    </div>
  )
}

export default App

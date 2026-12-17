
import { useState } from 'react'
import { supabase } from './supabaseClient'
import './App.css'

function App() {
  const [role, setRole] = useState('')
  const [mode, setMode] = useState('login')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)

  // ADMIN
  const [isAdmin, setIsAdmin] = useState(false)
  const [shops, setShops] = useState([])
  const [adminLoading, setAdminLoading] = useState(false)

  // CUSTOMER DASHBOARD
  const [isCustomer, setIsCustomer] = useState(false)
  const [customerLoading, setCustomerLoading] = useState(false)
  const [customerShops, setCustomerShops] = useState([])
  const [customerCategories, setCustomerCategories] = useState([])
  const [customerShopCategories, setCustomerShopCategories] = useState([])
  const [customerProducts, setCustomerProducts] = useState([])
  const [selectedCity, setSelectedCity] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedShop, setSelectedShop] = useState(null)
  const [customerSearch, setCustomerSearch] = useState('')

  // SHOPKEEPER
  const [isShopkeeper, setIsShopkeeper] = useState(false)
  const [shopDetails, setShopDetails] = useState(null)
  const [shopkeeperTab, setShopkeeperTab] = useState('overview')
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [shopCategories, setShopCategories] = useState([])
  const [shopkeeperLoading, setShopkeeperLoading] = useState(false)

  // PRODUCT FORM
  const [productName, setProductName] = useState('')
  const [productDescription, setProductDescription] = useState('')
  const [productPrice, setProductPrice] = useState('')
  const [productCategory, setProductCategory] = useState('')
  const [productImage, setProductImage] = useState(null)
  const [editingProduct, setEditingProduct] = useState(null)

  // SHOP PROFILE FORM
  const [profileAddress, setProfileAddress] = useState('')
  const [profileCity, setProfileCity] = useState('')
  const [profileState, setProfileState] = useState('')
  const [profilePincode, setProfilePincode] = useState('')

  const goBack = () => {
    setRole('')
    setMode('login')
    setMessage('')
  }

  const changeMode = (newMode) => {
    setMode(newMode)
    setMessage('')
  }

  // LOAD ADMIN SHOPS
  const loadAdminShops = async () => {
    setAdminLoading(true)

    const { data, error } = await supabase
      .from('shops')
      .select('id, shop_id, owner_name, shop_name, phone, address, status, created_at')
      .order('created_at', { ascending: false })

    if (error) {
      console.error(error)
      setMessage(error.message)
    } else {
      setShops(data || [])
      setMessage('')
    }

    setAdminLoading(false)
  }

  // ADMIN APPROVAL / REJECTION
  const updateShopStatus = async (shopId, newStatus) => {
    const action = newStatus === 'approved' ? 'approve' : 'reject'

    if (!window.confirm(`Are you sure you want to ${action} this shop?`)) {
      return
    }

    setAdminLoading(true)
    setMessage('')

    const { error } = await supabase.rpc('admin_set_shop_status', {
      p_shop_id: shopId,
      p_status: newStatus
    })

    if (error) {
      setMessage(error.message)
      setAdminLoading(false)
      return
    }

    setMessage(`Shop ${shopId} has been ${newStatus}.`)
    await loadAdminShops()
  }

  // LOAD CUSTOMER DASHBOARD DATA
  const loadCustomerData = async () => {
    setCustomerLoading(true)
    setMessage('')

    try {
      const [
        { data: shopData, error: shopError },
        { data: categoryData, error: categoryError },
        { data: shopCategoryData, error: shopCategoryError },
        { data: productData, error: productError }
      ] = await Promise.all([
        supabase.from('public_shops')
          .select('id, shop_id, shop_name, address, city, state, pincode')
          .order('shop_name'),
        supabase.from('categories')
          .select('id, name, slug, image_url')
          .order('name'),
        supabase.from('public_shop_categories')
          .select('shop_ref, category_id'),
        supabase.from('public_products')
          .select('id, shop_ref, shop_id, shop_name, city, state, category_id, category_name, name, description, price, image_url')
          .order('name')
      ])

      if (shopError) throw shopError
      if (categoryError) throw categoryError
      if (shopCategoryError) throw shopCategoryError
      if (productError) throw productError

      const safeShops = shopData || []
      setCustomerShops(safeShops)
      setCustomerCategories(categoryData || [])
      setCustomerShopCategories(shopCategoryData || [])
      setCustomerProducts(productData || [])

      const cities = [...new Set(safeShops.map(shop => shop.city?.trim()).filter(Boolean))]
      setSelectedCity(current => current && cities.includes(current) ? current : (cities[0] || ''))
    } catch (error) {
      console.error('Customer dashboard loading error:', error)
      setMessage(`Unable to load the marketplace: ${error.message}`)
    } finally {
      setCustomerLoading(false)
    }
  }

  // LOAD SHOPKEEPER DATA
  const loadShopkeeperData = async (shop) => {
    setShopkeeperLoading(true)
    setMessage('')

    try {
      const [
        { data: productData, error: productError },
        { data: categoryData, error: categoryError },
        { data: assignedData, error: assignedError }
      ] = await Promise.all([
        supabase
          .from('products')
          .select('*')
          .eq('shop_ref', shop.id)
          .order('created_at', { ascending: false }),

        supabase
          .from('categories')
          .select('*')
          .order('name'),

        supabase
          .from('shop_categories')
          .select('category_id')
          .eq('shop_ref', shop.id)
      ])

      if (productError) throw productError
      if (categoryError) throw categoryError
      if (assignedError) throw assignedError

      setProducts(productData || [])
      setCategories(categoryData || [])
      setShopCategories((assignedData || []).map(item => item.category_id))

      setProfileAddress(shop.address || '')
      setProfileCity(shop.city || '')
      setProfileState(shop.state || '')
      setProfilePincode(shop.pincode || '')
    } catch (error) {
      console.error(error)
      setMessage(error.message)
    } finally {
      setShopkeeperLoading(false)
    }
  }

  // REFRESH PRODUCTS
  const loadProducts = async () => {
    if (!shopDetails) return

    setShopkeeperLoading(true)

    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('shop_ref', shopDetails.id)
      .order('created_at', { ascending: false })

    if (error) {
      setMessage(error.message)
    } else {
      setProducts(data || [])
    }

    setShopkeeperLoading(false)
  }

  // RESET PRODUCT FORM
  const resetProductForm = () => {
    setProductName('')
    setProductDescription('')
    setProductPrice('')
    setProductCategory('')
    setProductImage(null)
    setEditingProduct(null)
  }

  // ADD OR UPDATE PRODUCT
  const handleProductSubmit = async (e) => {
    e.preventDefault()

    if (!shopDetails) return

    if (!productCategory || !shopCategories.includes(productCategory)) {
      setMessage('Please select a category assigned to your shop.')
      return
    }

    const price = Number(productPrice)

    if (!Number.isFinite(price) || price < 0) {
      setMessage('Please enter a valid product price.')
      return
    }

    setShopkeeperLoading(true)
    setMessage('')

    try {
      let imageUrl = editingProduct?.image_url || null

      if (productImage) {
        const extension = productImage.name.split('.').pop().toLowerCase()
        const filePath = `${shopDetails.id}/${crypto.randomUUID()}.${extension}`

        const { error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(filePath, productImage, {
            upsert: false,
            contentType: productImage.type
          })

        if (uploadError) throw uploadError

        const { data: publicData } = supabase.storage
          .from('product-images')
          .getPublicUrl(filePath)

        imageUrl = publicData.publicUrl
      }

      const productData = {
        name: productName.trim(),
        description: productDescription.trim(),
        price,
        category_id: productCategory,
        image_url: imageUrl
      }

      if (editingProduct) {
        const { error } = await supabase
          .from('products')
          .update(productData)
          .eq('id', editingProduct.id)
          .eq('shop_ref', shopDetails.id)

        if (error) throw error

        setMessage('Product updated successfully.')
      } else {
        const { error } = await supabase
          .from('products')
          .insert({
            ...productData,
            shop_ref: shopDetails.id
          })

        if (error) throw error

        setMessage('Product added successfully.')
      }

      resetProductForm()
      await loadProducts()
    } catch (error) {
      console.error(error)
      setMessage(error.message || 'Unable to save product.')
      setShopkeeperLoading(false)
    }
  }

  // EDIT PRODUCT
  const startEditingProduct = (product) => {
    setEditingProduct(product)
    setProductName(product.name)
    setProductDescription(product.description || '')
    setProductPrice(String(product.price))
    setProductCategory(product.category_id)
    setProductImage(null)
    setMessage('')
    setShopkeeperTab('products')
  }

  // DELETE PRODUCT
  const deleteProduct = async (product) => {
    if (!window.confirm(`Delete ${product.name}?`)) return

    setShopkeeperLoading(true)
    setMessage('')

    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id)
      .eq('shop_ref', shopDetails.id)

    if (error) {
      setMessage(error.message)
    } else {
      setMessage('Product deleted successfully.')
      await loadProducts()
    }

    setShopkeeperLoading(false)
  }

  // CHANGE PRODUCT AVAILABILITY
  const toggleAvailability = async (product) => {
    setShopkeeperLoading(true)

    const { error } = await supabase
      .from('products')
      .update({ is_available: !product.is_available })
      .eq('id', product.id)
      .eq('shop_ref', shopDetails.id)

    if (error) {
      setMessage(error.message)
    } else {
      setMessage('Product availability updated.')
      await loadProducts()
    }

    setShopkeeperLoading(false)
  }

  // SAVE SHOP CATEGORIES
  const toggleShopCategory = async (categoryId) => {
    if (!shopDetails) return

    setShopkeeperLoading(true)
    setMessage('')

    const alreadySelected = shopCategories.includes(categoryId)

    try {
      if (alreadySelected) {
        const { error } = await supabase
          .from('shop_categories')
          .delete()
          .eq('shop_ref', shopDetails.id)
          .eq('category_id', categoryId)

        if (error) throw error

        setShopCategories(previous =>
          previous.filter(id => id !== categoryId)
        )
      } else {
        const { error } = await supabase
          .from('shop_categories')
          .insert({
            shop_ref: shopDetails.id,
            category_id: categoryId
          })

        if (error) throw error

        setShopCategories(previous => [...previous, categoryId])
      }

      setMessage('Shop categories updated.')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setShopkeeperLoading(false)
    }
  }

  // SAVE SHOP PROFILE
  const saveShopProfile = async (e) => {
    e.preventDefault()

    if (!/^[0-9]{6}$/.test(profilePincode)) {
      setMessage('PIN code must contain exactly 6 digits.')
      return
    }

    setShopkeeperLoading(true)
    setMessage('')

    const { data, error } = await supabase
      .from('shops')
      .update({
        address: profileAddress.trim(),
        city: profileCity.trim(),
        state: profileState.trim(),
        pincode: profilePincode
      })
      .eq('id', shopDetails.id)
      .select('*')
      .single()

    if (error) {
      setMessage(error.message)
    } else {
      setShopDetails(data)
      setMessage('Shop profile updated successfully.')
    }

    setShopkeeperLoading(false)
  }

  // LOGOUT
  const handleLogout = async () => {
    setLoading(true)

    const { error } = await supabase.auth.signOut()

    if (error) {
      setMessage(error.message)
      setLoading(false)
      return
    }

    setIsAdmin(false)
    setIsShopkeeper(false)
    setIsCustomer(false)
    setCustomerShops([])
    setCustomerCategories([])
    setCustomerShopCategories([])
    setCustomerProducts([])
    setSelectedShop(null)
    setSelectedCategory('')
    setCustomerSearch('')
    setShopDetails(null)
    setShops([])
    setProducts([])
    setCategories([])
    setShopCategories([])
    setRole('')
    setMode('login')
    setMessage('')
    resetProductForm()
    setLoading(false)
  }

  // LOGIN AND REGISTRATION
  const handleSubmit = async (e) => {
    e.preventDefault()

    if (loading) return

    const form = new FormData(e.currentTarget)

    const email = form.get('email')?.toString().trim()
    const password = form.get('password')?.toString()
    const confirmPassword = form.get('confirmPassword')?.toString()

    if (mode === 'register' && password !== confirmPassword) {
      setMessage('Passwords do not match.')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      if (mode === 'register') {
        if (role === 'Admin') {
          throw new Error('Admin registration is not available.')
        }

        const fullName = form.get('fullName')?.toString().trim()
        const phone = form.get('phone')?.toString().trim()

        let metadata = {}

        if (role === 'Customer') {
          metadata = {
            full_name: fullName,
            username: form.get('username')?.toString().trim(),
            phone,
            role: 'customer'
          }
        } else if (role === 'Shopkeeper') {
          metadata = {
            full_name: fullName,
            shop_name: form.get('shopName')?.toString().trim(),
            shop_address: form.get('shopAddress')?.toString().trim(),
            phone,
            role: 'shopkeeper'
          }
        }

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: metadata }
        })

        if (error) throw error

        if (role === 'Shopkeeper') {
          setMessage(
            data.session
              ? 'Registration successful! Your shop is pending admin approval.'
              : 'Registration successful! Please verify your email. Your shop will remain pending until admin approval.'
          )
        } else {
          setMessage(
            data.session
              ? 'Account created successfully! You can now log in.'
              : 'Registration successful! Please verify your email before logging in.'
          )
        }

        setMode('login')
      } else if (mode === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password
        })

        if (error) throw error

        // ADMIN LOGIN
        if (role === 'Admin') {
          if (data.user?.app_metadata?.role !== 'admin') {
            await supabase.auth.signOut()
            throw new Error('Access denied. This account is not an administrator.')
          }

          setIsAdmin(true)
          setRole('')
          setMessage('')
          await loadAdminShops()
          return
        }

        // CUSTOMER LOGIN
        if (role === 'Customer') {
          await loadCustomerData()
          setIsCustomer(true)
          setRole('')
          setMessage('')
          return
        }

        // SHOPKEEPER LOGIN
        if (role === 'Shopkeeper') {
          const { data: shop, error: shopError } = await supabase
            .from('shops')
            .select('*')
            .eq('owner_id', data.user.id)
            .maybeSingle()

          if (shopError) throw shopError

          if (!shop) {
            await supabase.auth.signOut()
            setMessage('No shop registration was found for this account.')
            return
          }

          if (shop.status === 'pending') {
            await supabase.auth.signOut()
            setMessage('Your shop registration is awaiting admin approval.')
            return
          }

          if (shop.status === 'rejected') {
            await supabase.auth.signOut()
            setMessage('Your shop registration was rejected. Please contact admin.')
            return
          }

          if (shop.status !== 'approved') {
            await supabase.auth.signOut()
            setMessage('Your shop account is not approved.')
            return
          }

          setShopDetails(shop)
          await loadShopkeeperData(shop)
          setIsShopkeeper(true)
          setShopkeeperTab('overview')
          setRole('')
          setMessage('')
          return
        }
      }
    } catch (error) {
      console.error('Authentication error:', error)
      setMessage(error.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ADMIN DASHBOARD
  if (isAdmin) {
    const pendingCount = shops.filter(shop => shop.status === 'pending').length
    const approvedCount = shops.filter(shop => shop.status === 'approved').length
    const rejectedCount = shops.filter(shop => shop.status === 'rejected').length

    return (
      <div className="app">
        <nav className="navbar">
          <div className="brand">
            <span className="brand-icon">L</span>
            <span>Localliyo Admin</span>
          </div>
          <button className="submit-button" onClick={handleLogout} disabled={loading}>
            Logout
          </button>
        </nav>

        <main className="admin-page">
          <div className="admin-header">
            <span className="welcome-tag">ADMINISTRATION</span>
            <h1>Admin Dashboard</h1>
            <p>Manage and verify local shop registrations.</p>
          </div>

          <div className="admin-stats">
            <div className="admin-stat-card"><h2>{shops.length}</h2><p>Total Shops</p></div>
            <div className="admin-stat-card"><h2>{pendingCount}</h2><p>Pending</p></div>
            <div className="admin-stat-card"><h2>{approvedCount}</h2><p>Approved</p></div>
            <div className="admin-stat-card"><h2>{rejectedCount}</h2><p>Rejected</p></div>
          </div>

          <div className="admin-section">
            <div className="admin-section-heading">
              <h2>Shop Registrations</h2>
              <button className="admin-refresh-button" onClick={loadAdminShops} disabled={adminLoading}>
                {adminLoading ? 'Loading...' : 'Refresh'}
              </button>
            </div>

            {message && <div className="form-message">{message}</div>}

            {adminLoading && shops.length === 0 ? (
              <p>Loading shop registrations...</p>
            ) : shops.length === 0 ? (
              <p>No shop registrations found.</p>
            ) : (
              <div className="admin-shop-list">
                {shops.map(shop => (
                  <div className="admin-shop-card" key={shop.id}>
                    <div className="admin-shop-details">
                      <h3>{shop.shop_name}</h3>
                      <p><strong>Shop ID:</strong> {shop.shop_id}</p>
                      <p><strong>Owner:</strong> {shop.owner_name}</p>
                      <p><strong>Phone:</strong> {shop.phone}</p>
                      <p><strong>Address:</strong> {shop.address}</p>
                      <span className={`shop-status ${shop.status}`}>
                        {shop.status.toUpperCase()}
                      </span>
                    </div>

                    {shop.status === 'pending' && (
                      <div className="admin-shop-actions">
                        <button className="approve-button" disabled={adminLoading}
                          onClick={() => updateShopStatus(shop.shop_id, 'approved')}>
                          Approve
                        </button>
                        <button className="reject-button" disabled={adminLoading}
                          onClick={() => updateShopStatus(shop.shop_id, 'rejected')}>
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </main>

        <footer>© 2026 Localliyo. Admin Management Panel.</footer>
      </div>
    )
  }

  // CUSTOMER DASHBOARD
  if (isCustomer) {
    const cityShops = customerShops.filter(shop =>
      (shop.city || '').trim().toLowerCase() === selectedCity.trim().toLowerCase()
    )
    const categoryShopIds = selectedCategory
      ? customerShopCategories.filter(item => item.category_id === selectedCategory).map(item => item.shop_ref)
      : null
    const visibleShops = cityShops.filter(shop => {
      const matchesCategory = !categoryShopIds || categoryShopIds.includes(shop.id)
      const search = customerSearch.trim().toLowerCase()
      const matchesSearch = !search || `${shop.shop_name} ${shop.address} ${shop.city}`.toLowerCase().includes(search)
      return matchesCategory && matchesSearch
    })
    const visibleProducts = customerProducts.filter(product => {
      const matchesCity = (product.city || '').trim().toLowerCase() === selectedCity.trim().toLowerCase()
      const matchesCategory = !selectedCategory || product.category_id === selectedCategory
      const matchesShop = !selectedShop || product.shop_ref === selectedShop.id
      const search = customerSearch.trim().toLowerCase()
      const matchesSearch = !search || `${product.name} ${product.description || ''} ${product.shop_name}`.toLowerCase().includes(search)
      return matchesCity && matchesCategory && matchesShop && matchesSearch
    })
    const activeCategory = customerCategories.find(category => category.id === selectedCategory)

    return (
      <div className="app">
        <nav className="navbar customer-navbar">
          <div className="brand"><span className="brand-icon">L</span><span>Localliyo</span></div>
          <div className="customer-nav-actions">
            <span className="nav-tag">SHOP LOCAL. LIVE BETTER.</span>
            <button className="submit-button" onClick={handleLogout} disabled={loading}>Logout</button>
          </div>
        </nav>

        <main className="customer-page">
          <section className="customer-welcome">
            <span className="welcome-tag">YOUR NEIGHBOURHOOD MARKETPLACE</span>
            <h1>Discover your local market.</h1>
            <p>Explore approved shops and products available in your city.</p>
            <div className="customer-controls">
              <label>Choose your city
                <select value={selectedCity} onChange={e => { setSelectedCity(e.target.value); setSelectedShop(null) }}>
                  {customerShops.length === 0 && <option value="">No cities available yet</option>}
                  {[...new Set(customerShops.map(shop => shop.city?.trim()).filter(Boolean))].sort().map(city => <option key={city} value={city}>{city}</option>)}
                </select>
              </label>
              <label className="customer-search-label">Search shops or products
                <input value={customerSearch} onChange={e => setCustomerSearch(e.target.value)} placeholder="Try grocery, fruits, or shop name..." />
              </label>
            </div>
          </section>

          {message && <div className="form-message" role="status">{message}</div>}
          {customerLoading ? <p className="customer-empty">Loading local shops and products...</p> : (
            <>
              <section className="customer-section">
                <div className="customer-section-heading">
                  <div><h2>Shop by category</h2><p>Choose a category to explore matching local shops.</p></div>
                  {selectedCategory && <button className="customer-clear-button" onClick={() => { setSelectedCategory(''); setSelectedShop(null) }}>Clear category</button>}
                </div>
                <div className="customer-category-grid">
                  {customerCategories.map(category => (
                    <button key={category.id} className={`customer-category-card ${selectedCategory === category.id ? 'active' : ''}`} onClick={() => { setSelectedCategory(selectedCategory === category.id ? '' : category.id); setSelectedShop(null) }}>
                      {category.image_url ? <img src={category.image_url} alt={category.name} loading="lazy" /> : <div className="customer-category-placeholder">🛍️</div>}
                      <span>{category.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="customer-section">
                <div className="customer-section-heading">
                  <div><h2>{selectedCategory ? `Shops for ${activeCategory?.name || 'this category'}` : `Approved shops in ${selectedCity || 'your city'}`}</h2><p>{visibleShops.length} shop(s) found</p></div>
                  {selectedShop && <button className="customer-clear-button" onClick={() => setSelectedShop(null)}>View all shops</button>}
                </div>
                {visibleShops.length === 0 ? <p className="customer-empty">No approved shops match this selection yet. Shops must add their city and select categories to appear here.</p> : (
                  <div className="customer-shop-grid">
                    {visibleShops.map(shop => (
                      <button key={shop.id} className={`customer-shop-card ${selectedShop?.id === shop.id ? 'active' : ''}`} onClick={() => setSelectedShop(selectedShop?.id === shop.id ? null : shop)}>
                        <span className="customer-shop-icon">🏪</span><span className="customer-shop-name">{shop.shop_name}</span><span className="customer-shop-address">{shop.address}{shop.address ? ', ' : ''}{shop.city}</span><span className="customer-shop-link">{selectedShop?.id === shop.id ? 'Selected' : 'View products →'}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="customer-section">
                <div className="customer-section-heading"><div><h2>{selectedShop ? `Products at ${selectedShop.shop_name}` : `Available products in ${selectedCity || 'your city'}`}</h2><p>{visibleProducts.length} product(s) found</p></div></div>
                {visibleProducts.length === 0 ? <p className="customer-empty">No available products match your selection yet.</p> : (
                  <div className="customer-product-grid">
                    {visibleProducts.map(product => (
                      <article className="customer-product-card" key={product.id}>
                        {product.image_url ? <img src={product.image_url} alt={product.name} loading="lazy" /> : <div className="customer-product-placeholder">🛍️</div>}
                        <div className="customer-product-info"><span className="customer-product-category">{product.category_name}</span><h3>{product.name}</h3><p>{product.description || 'No description provided.'}</p><strong>₹{Number(product.price).toFixed(2)}</strong><small>{product.shop_name}</small></div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </main>
        <footer>© 2026 Localliyo. Supporting local businesses, one shop at a time.</footer>
      </div>
    )
  }

  // SHOPKEEPER DASHBOARD
  if (isShopkeeper && shopDetails) {
    return (
      <div className="app">
        <nav className="navbar">
          <div className="brand">
            <span className="brand-icon">L</span>
            <span>Localliyo</span>
          </div>
          <button className="submit-button" onClick={handleLogout} disabled={loading}>
            Logout
          </button>
        </nav>

        <main className="admin-page">
          <div className="admin-header">
            <span className="welcome-tag">SHOPKEEPER PANEL</span>
            <h1>Welcome, {shopDetails.owner_name}</h1>
            <p>{shopDetails.shop_name} · Shop ID: {shopDetails.shop_id}</p>
          </div>

          <div className="shopkeeper-tabs">
            {[
              ['overview', 'Overview'],
              ['products', 'My Products'],
              ['categories', 'My Categories'],
              ['profile', 'Shop Profile']
            ].map(([tab, label]) => (
              <button
                key={tab}
                className={shopkeeperTab === tab ? 'active' : ''}
                onClick={() => {
                  setShopkeeperTab(tab)
                  setMessage('')
                  if (tab !== 'products') resetProductForm()
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {message && <div className="form-message" role="status">{message}</div>}

          {shopkeeperLoading && <p>Loading...</p>}

          {!shopkeeperLoading && shopkeeperTab === 'overview' && (
            <section className="admin-section">
              <h2>Shop Overview</h2>
              <div className="admin-stats">
                <div className="admin-stat-card">
                  <h2>{products.length}</h2>
                  <p>Total Products</p>
                </div>
                <div className="admin-stat-card">
                  <h2>{products.filter(p => p.is_available).length}</h2>
                  <p>Available</p>
                </div>
                <div className="admin-stat-card">
                  <h2>{shopCategories.length}</h2>
                  <p>Selected Categories</p>
                </div>
              </div>
              <p><strong>Shop Name:</strong> {shopDetails.shop_name}</p>
              <p><strong>Shop ID:</strong> {shopDetails.shop_id}</p>
              <p><strong>Address:</strong> {shopDetails.address}</p>
              <p><strong>City:</strong> {shopDetails.city || 'Not added'}</p>
              <p><strong>State:</strong> {shopDetails.state || 'Not added'}</p>
              <p><strong>PIN Code:</strong> {shopDetails.pincode || 'Not added'}</p>
            </section>
          )}

          {!shopkeeperLoading && shopkeeperTab === 'categories' && (
            <section className="admin-section">
              <h2>My Shop Categories</h2>
              <p>Select all categories that describe your shop.</p>
              <div className="shop-category-list">
                {categories.map(category => (
                  <label key={category.id} className="shop-category-option">
                    <input
                      type="checkbox"
                      checked={shopCategories.includes(category.id)}
                      onChange={() => toggleShopCategory(category.id)}
                      disabled={shopkeeperLoading}
                    />
                    {category.name}
                  </label>
                ))}
              </div>
            </section>
          )}

          {!shopkeeperLoading && shopkeeperTab === 'products' && (
            <section className="admin-section">
              <h2>{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>

              {shopCategories.length === 0 ? (
                <p>Please select your shop categories before adding products.</p>
              ) : (
                <form className="shopkeeper-form" onSubmit={handleProductSubmit}>
                  <label>
                    Product Name
                    <input value={productName} onChange={e => setProductName(e.target.value)}
                      required maxLength="100" placeholder="Enter product name" />
                  </label>

                  <label>
                    Description
                    <textarea value={productDescription}
                      onChange={e => setProductDescription(e.target.value)}
                      rows="3" placeholder="Describe your product" />
                  </label>

                  <label>
                    Price (₹)
                    <input type="number" min="0" step="0.01" required
                      value={productPrice} onChange={e => setProductPrice(e.target.value)}
                      placeholder="Enter price" />
                  </label>

                  <label>
                    Category
                    <select required value={productCategory}
                      onChange={e => setProductCategory(e.target.value)}>
                      <option value="">Select category</option>
                      {categories.filter(c => shopCategories.includes(c.id)).map(c => (
                        <option value={c.id} key={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Product Image
                    <input type="file" accept="image/jpeg,image/png,image/webp"
                      onChange={e => {
                        const file = e.target.files?.[0] || null
                        if (file && file.size > 5 * 1024 * 1024) {
                          setMessage('Image must be 5 MB or smaller.')
                          e.target.value = ''
                          setProductImage(null)
                        } else {
                          setProductImage(file)
                          setMessage('')
                        }
                      }} />
                  </label>

                  {editingProduct?.image_url && !productImage && (
                    <p>Current image: <a href={editingProduct.image_url} target="_blank" rel="noreferrer">View image</a></p>
                  )}

                  <button className="submit-button" type="submit" disabled={shopkeeperLoading}>
                    {editingProduct ? 'Save Changes' : 'Add Product'}
                  </button>

                  {editingProduct && (
                    <button type="button" className="admin-refresh-button"
                      onClick={resetProductForm}>
                      Cancel Editing
                    </button>
                  )}
                </form>
              )}

              <hr />
              <h2>My Products ({products.length})</h2>

              {products.length === 0 ? (
                <p>You have not added any products yet.</p>
              ) : (
                <div className="shopkeeper-product-list">
                  {products.map(product => (
                    <div className="admin-shop-card" key={product.id}>
                      {product.image_url && (
                        <img className="shopkeeper-product-image"
                          src={product.image_url} alt={product.name} />
                      )}
                      <div className="admin-shop-details">
                        <h3>{product.name}</h3>
                        <p><strong>Price:</strong> ₹{Number(product.price).toFixed(2)}</p>
                        <p>{product.description}</p>
                        <p>{product.is_available ? 'Available' : 'Unavailable'}</p>
                      </div>
                      <div className="admin-shop-actions">
                        <button className="admin-refresh-button"
                          onClick={() => startEditingProduct(product)}>Edit</button>
                        <button className="approve-button"
                          onClick={() => toggleAvailability(product)}>
                          {product.is_available ? 'Mark Unavailable' : 'Mark Available'}
                        </button>
                        <button className="reject-button"
                          onClick={() => deleteProduct(product)}>Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {!shopkeeperLoading && shopkeeperTab === 'profile' && (
            <section className="admin-section">
              <h2>Shop Profile</h2>
              <form className="shopkeeper-form" onSubmit={saveShopProfile}>
                <label>
                  Shop Name
                  <input value={shopDetails.shop_name || ''} disabled />
                </label>
                <label>
                  Owner Name
                  <input value={shopDetails.owner_name || ''} disabled />
                </label>
                <label>
                  Phone Number
                  <input value={shopDetails.phone || ''} disabled />
                </label>
                <label>
                  Complete Address
                  <textarea rows="3" required value={profileAddress}
                    onChange={e => setProfileAddress(e.target.value)} />
                </label>
                <label>
                  City
                  <input required value={profileCity}
                    onChange={e => setProfileCity(e.target.value)} />
                </label>
                <label>
                  State
                  <input required value={profileState}
                    onChange={e => setProfileState(e.target.value)} />
                </label>
                <label>
                  PIN Code
                  <input required maxLength="6" inputMode="numeric"
                    pattern="[0-9]{6}" value={profilePincode}
                    onChange={e => setProfilePincode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
                </label>
                <button className="submit-button" type="submit" disabled={shopkeeperLoading}>
                  Save Shop Profile
                </button>
              </form>
            </section>
          )}
        </main>

        <footer>© 2026 Localliyo. Shop local. Live better.</footer>
      </div>
    )
  }

  // HOMEPAGE AND AUTHENTICATION
  return (
    <div className="app">
      <nav className="navbar">
        <div className="brand">
          <span className="brand-icon">L</span>
          <span>Localliyo</span>
        </div>
        <span className="nav-tag">SHOP LOCAL. LIVE BETTER.</span>
      </nav>

      {!role ? (
        <main className="hero">
          <div className="hero-content">
            <span className="welcome-tag">YOUR NEIGHBOURHOOD MARKETPLACE</span>
            <h1>Your Local Market,<br /><span>One Tap Away.</span></h1>
            <p className="description">
              Discover local stores, explore products and support the businesses around you with Localliyo.
            </p>
            <h2>How would you like to continue?</h2>

            <div className="role-cards">
              <button className="role-card" onClick={() => { setRole('Customer'); setMessage('') }}>
                <span className="role-icon">🛍️</span>
                <span className="role-title">I'm a Customer</span>
                <span className="role-description">Discover shops and shop nearby.</span>
                <span className="role-arrow">→</span>
              </button>
              <button className="role-card" onClick={() => { setRole('Shopkeeper'); setMessage('') }}>
                <span className="role-icon">🏪</span>
                <span className="role-title">I'm a Shopkeeper</span>
                <span className="role-description">Manage your shop and grow your business.</span>
                <span className="role-arrow">→</span>
              </button>
            </div>

            <button type="button" className="admin-login-link"
              onClick={() => { setRole('Admin'); setMode('login'); setMessage('') }}>
              Admin Login
            </button>
          </div>

          <div className="hero-visual">
            <div className="visual-circle">
              <span className="visual-emoji">🛒</span>
              <span className="floating-bag">🛍️</span>
              <span className="floating-store">🏬</span>
            </div>
            <p>Discover. Shop. Support Local.</p>
          </div>
        </main>
      ) : (
        <main className="auth-page">
          <section className="auth-card">
            <button type="button" className="back-button" onClick={goBack}>
              <span>←</span> Back to Home
            </button>

            <div className="auth-heading">
              <span className="auth-icon">
                {role === 'Customer' ? '🛍️' : role === 'Shopkeeper' ? '🏪' : '🔐'}
              </span>
              <h1>
                {role === 'Admin' ? 'Admin Login' :
                  `${role} ${mode === 'login' ? 'Login' : 'Registration'}`}
              </h1>
              <p>
                {role === 'Customer'
                  ? 'Your neighbourhood shopping experience starts here.'
                  : role === 'Shopkeeper'
                    ? 'Bring your local business online with Localliyo.'
                    : 'Secure administrator access to Localliyo.'}
              </p>
            </div>

            {role !== 'Admin' && (
              <div className="auth-tabs">
                <button type="button" className={mode === 'login' ? 'active' : ''}
                  onClick={() => changeMode('login')}>Login</button>
                <button type="button" className={mode === 'register' ? 'active' : ''}
                  onClick={() => changeMode('register')}>Create Account</button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              {mode === 'register' && role !== 'Admin' && (
                <>
                  <label>
                    {role === 'Customer' ? 'Full Name' : "Shop Owner's Name"}
                    <input name="fullName" type="text" required placeholder="Enter your name" />
                  </label>

                  {role === 'Customer' && (
                    <label>
                      Username
                      <input name="username" type="text" required minLength="3"
                        maxLength="30" placeholder="Choose a username" />
                    </label>
                  )}

                  {role === 'Shopkeeper' && (
                    <>
                      <label>
                        Shop Name
                        <input name="shopName" type="text" required placeholder="Enter your shop name" />
                      </label>
                      <label>
                        Shop Address
                        <textarea name="shopAddress" required rows="3"
                          placeholder="Enter your complete shop address" />
                      </label>
                    </>
                  )}

                  <label>
                    Email Address
                    <input name="email" type="email" required placeholder="Enter your email" />
                  </label>
                  <label>
                    Phone Number
                    <input name="phone" type="tel" pattern="[0-9]{10}"
                      maxLength="10" required placeholder="10-digit mobile number" />
                  </label>
                </>
              )}

              {mode === 'login' && (
                <label>
                  Email Address
                  <input name="email" type="email" required placeholder="Enter your registered email" />
                </label>
              )}

              <label>
                Password
                <input name="password" type="password" minLength="8"
                  required placeholder="Enter your password" />
              </label>

              {mode === 'register' && role !== 'Admin' && (
                <label>
                  Confirm Password
                  <input name="confirmPassword" type="password" minLength="8"
                    required placeholder="Confirm your password" />
                </label>
              )}

              {role === 'Shopkeeper' && mode === 'register' && (
                <div className="approval-note">
                  <strong>Shop Verification Process</strong>
                  Your unique Shop ID will be generated when you submit your registration.
                  Your account will remain pending until admin approval.
                </div>
              )}

              {message && <div className="form-message" role="status">{message}</div>}

              <button className="submit-button" type="submit" disabled={loading}>
                {loading ? 'Please wait...' :
                  mode === 'login'
                    ? role === 'Admin' ? 'Login as Admin' : 'Login to Localliyo'
                    : 'Submit Registration'}
              </button>
            </form>

            {role !== 'Admin' && (
              <p className="auth-switch">
                {mode === 'login' ? "Don't have an account?" : 'Already have an account?'}
                <button type="button"
                  onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}>
                  {mode === 'login' ? 'Create Account' : 'Login'}
                </button>
              </p>
            )}
          </section>
        </main>
      )}

      <footer>© 2026 Localliyo. Supporting local businesses, one shop at a time.</footer>
    </div>
  )
}

export default App

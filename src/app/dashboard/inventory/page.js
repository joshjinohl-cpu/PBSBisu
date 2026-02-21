"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Search, Plus, Loader2, X, Trash2, Edit } from "lucide-react"; // Nagdagdag ng Trash at Edit icons
import "./inventory.styles.css";

export default function Inventory() {
  // ... existing states (products, searchTerm, loading, isModalOpen, newProduct) ...
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({ product_name: "", stock_quantity: 0, price: 0 });

  // BAGONG STATES PARA SA EDIT
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  useEffect(() => { fetchProducts(); }, []);

  async function fetchProducts() {
    setLoading(true);
    const { data, error } = await supabase.from('products').select('*').order('product_id', { ascending: false });
    if (!error) setProducts(data || []);
    setLoading(false);
  }

  // --- DELETE FUNCTION ---
  const handleDelete = async (id, name) => {
    const confirmDelete = confirm(`Sigurado ka bang gusto mong burahin ang "${name}"?`);
    if (confirmDelete) {
      const { error } = await supabase.from('products').delete().eq('product_id', id);
      if (!error) {
        setProducts(products.filter(p => p.product_id !== id));
        alert("Deleted successfully!");
      } else {
        alert("Error deleting: " + error.message);
      }
    }
  };

  // --- EDIT FUNCTIONS ---
  const openEditModal = (product) => {
    setEditingProduct(product);
    setIsEditModalOpen(true);
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    const { error } = await supabase
      .from('products')
      .update({
        product_name: editingProduct.product_name,
        stock_quantity: parseInt(editingProduct.stock_quantity),
        price: parseFloat(editingProduct.price)
      })
      .eq('product_id', editingProduct.product_id);

    if (!error) {
      setIsEditModalOpen(false);
      fetchProducts();
      alert("Updated successfully!");
    } else {
      alert("Update error: " + error.message);
    }
  };

  // ... handleAddProduct function ...
  const handleAddProduct = async (e) => {
    e.preventDefault();
    const { error } = await supabase.from('products').insert([newProduct]);
    if (!error) { setIsModalOpen(false); fetchProducts(); setNewProduct({ product_name: "", stock_quantity: 0, price: 0 }); }
  };

  const filteredProducts = products.filter(item =>
    item.product_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="inventory-section">
      {/* ... Header and Search ... */}
      <div className="table-card">
        <div className="table-header-container">
            <div className="flex flex-col">
                <h2 className="text-xl font-bold text-gray-800">Product Inventory</h2>
                <p className="text-sm text-gray-500">Manage your fish stocks and pricing</p>
            </div>
            <div className="header-controls">
                <div className="search-wrapper">
                    <Search size={18} className="search-icon" />
                    <input type="text" placeholder="Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}/>
                </div>
                <button className="add-product-btn" onClick={() => setIsModalOpen(true)}><Plus size={18} /> Add Product</button>
            </div>
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>PRODUCT ID</th>
                <th>NAME</th>
                <th>STOCK</th>
                <th>PRICE</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.map((item) => (
                <tr key={item.product_id}>
                  <td>#PROD-{item.product_id}</td>
                  <td className="font-semibold">{item.product_name}</td>
                  <td>{item.stock_quantity}</td>
                  <td>₱{item.price}</td>
                  <td className="action-cell">
                    {/* EDIT BUTTON */}
                    <button className="edit-icon-btn" onClick={() => openEditModal(item)}>
                      <Edit size={18} />
                    </button>
                    {/* DELETE BUTTON */}
                    <button className="delete-icon-btn" onClick={() => handleDelete(item.product_id, item.product_name)}>
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- ADD MODAL (Existing) --- */}
      {isModalOpen && (
        <div className="modal-overlay">
            <div className="modal-content">
                <div className="modal-header">
                    <h3>Add New Product</h3>
                    <button onClick={() => setIsModalOpen(false)}><X size={20}/></button>
                </div>
                <form onSubmit={handleAddProduct}>
                    <div className="form-group">
                        <label>Product Name</label>
                        <input type="text" required onChange={(e) => setNewProduct({...newProduct, product_name: e.target.value})} />
                    </div>
                    <div className="form-row">
                        <div className="form-group">
                            <label>Stock</label>
                            <input type="number" required onChange={(e) => setNewProduct({...newProduct, stock_quantity: e.target.value})} />
                        </div>
                        <div className="form-group">
                            <label>Price</label>
                            <input type="number" step="0.01" required onChange={(e) => setNewProduct({...newProduct, price: e.target.value})} />
                        </div>
                    </div>
                    <button type="submit" className="btn-save">Save Product</button>
                </form>
            </div>
        </div>
      )}

      {/* --- EDIT MODAL (New) --- */}
      {isEditModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Edit Stock: {editingProduct?.product_name}</h3>
              <button onClick={() => setIsEditModalOpen(false)}><X size={20}/></button>
            </div>
            <form onSubmit={handleUpdateProduct}>
              <div className="form-group">
                <label>Product Name</label>
                <input 
                  type="text" 
                  value={editingProduct.product_name} 
                  onChange={(e) => setEditingProduct({...editingProduct, product_name: e.target.value})} 
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Update Stock</label>
                  <input 
                    type="number" 
                    value={editingProduct.stock_quantity} 
                    onChange={(e) => setEditingProduct({...editingProduct, stock_quantity: e.target.value})} 
                  />
                </div>
                <div className="form-group">
                  <label>Update Price (₱)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    value={editingProduct.price} 
                    onChange={(e) => setEditingProduct({...editingProduct, price: e.target.value})} 
                  />
                </div>
              </div>
              <button type="submit" className="btn-save update-btn">Update Product</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
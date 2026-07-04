// app/restaurants/[slug]/loading.tsx
export default function Loading() {
  return (
    <div style={{ background: '#faf8f5', minHeight: '100vh' }}>
      <div className="h-[60vh] min-h-[400px] w-full bg-gray-200 animate-pulse" />
      <div className="max-w-[1300px] mx-auto p-6 space-y-4">
        <div className="h-6 w-1/3 bg-gray-200 rounded animate-pulse" />
        <div className="h-4 w-1/2 bg-gray-200 rounded animate-pulse" />
      </div>
    </div>
  );
}
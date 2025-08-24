import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Settings, BarChart3, Users } from 'lucide-react';

export default function Home() {
  return (
    <div className='min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4'>
      <div className='max-w-4xl w-full'>
        <div className='text-center mb-12'>
          <h1 className='text-4xl font-bold text-gray-900 mb-4'>Marketing CMS Dashboard</h1>
          <p className='text-xl text-gray-600 mb-8'>マーケティングキャンペーンとコンテンツを管理するためのCMSプラットフォーム</p>
        </div>

        <div className='grid grid-cols-1 md:grid-cols-3 gap-6 mb-8'>
          <Card className='hover:shadow-lg transition-shadow'>
            <CardHeader className='text-center'>
              <Settings className='h-12 w-12 mx-auto mb-4 text-blue-600' />
              <CardTitle>CMS管理</CardTitle>
              <CardDescription>キャンペーン、クーポン、ルーレットシステムを管理</CardDescription>
            </CardHeader>
          </Card>

          <Card className='hover:shadow-lg transition-shadow'>
            <CardHeader className='text-center'>
              <BarChart3 className='h-12 w-12 mx-auto mb-4 text-green-600' />
              <CardTitle>分析・レポート</CardTitle>
              <CardDescription>キャンペーンのパフォーマンスと統計を確認</CardDescription>
            </CardHeader>
          </Card>

          <Card className='hover:shadow-lg transition-shadow'>
            <CardHeader className='text-center'>
              <Users className='h-12 w-12 mx-auto mb-4 text-purple-600' />
              <CardTitle>ユーザー管理</CardTitle>
              <CardDescription>組織とユーザーアカウントの管理</CardDescription>
            </CardHeader>
          </Card>
        </div>

        <div className='text-center'>
          <Link href='/admin'>
            <Button size='lg' className='text-lg px-8 py-6'>
              管理画面を開く
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Activity, Gift, RotateCcw, FileText, Settings, BarChart3, Plus, Eye } from 'lucide-react';

export default function AdminDashboard() {
  return (
    <div className='container mx-auto p-6'>
      <div className='mb-8'>
        <h1 className='text-3xl font-bold text-gray-900'>Marketing CMS管理画面</h1>
        <p className='text-gray-600 mt-2'>キャンペーン、クーポン、ページを管理しましょう</p>
      </div>

      <Tabs defaultValue='dashboard' className='w-full'>
        <TabsList className='grid w-full grid-cols-6'>
          <TabsTrigger value='dashboard'>ダッシュボード</TabsTrigger>
          <TabsTrigger value='campaigns'>キャンペーン</TabsTrigger>
          <TabsTrigger value='coupons'>クーポン</TabsTrigger>
          <TabsTrigger value='roulette'>ルーレット</TabsTrigger>
          <TabsTrigger value='pages'>ページ</TabsTrigger>
          <TabsTrigger value='settings'>設定</TabsTrigger>
        </TabsList>

        <TabsContent value='dashboard' className='space-y-6'>
          <div className='grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6'>
            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium'>アクティブキャンペーン</CardTitle>
                <Activity className='h-4 w-4 text-muted-foreground' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>12</div>
                <p className='text-xs text-muted-foreground'>前月比 +20.1%</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium'>発行済みクーポン</CardTitle>
                <Gift className='h-4 w-4 text-muted-foreground' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>1,234</div>
                <p className='text-xs text-muted-foreground'>前月比 +15.3%</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium'>ルーレット回転数</CardTitle>
                <RotateCcw className='h-4 w-4 text-muted-foreground' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>5,678</div>
                <p className='text-xs text-muted-foreground'>前月比 +8.7%</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium'>総ページビュー</CardTitle>
                <BarChart3 className='h-4 w-4 text-muted-foreground' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>89,012</div>
                <p className='text-xs text-muted-foreground'>前月比 +12.4%</p>
              </CardContent>
            </Card>
          </div>

          <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
            <Card>
              <CardHeader>
                <CardTitle>最近のキャンペーン</CardTitle>
                <CardDescription>最新のキャンペーン活動</CardDescription>
              </CardHeader>
              <CardContent>
                <div className='space-y-4'>
                  <div className='flex items-center justify-between'>
                    <div>
                      <p className='font-medium'>春のスタンプラリー</p>
                      <p className='text-sm text-muted-foreground'>公開中 • 2024/03/01 - 2024/04/30</p>
                    </div>
                    <Button variant='outline' size='sm'>
                      <Eye className='h-4 w-4 mr-2' />
                      詳細
                    </Button>
                  </div>
                  <div className='flex items-center justify-between'>
                    <div>
                      <p className='font-medium'>新商品発売記念</p>
                      <p className='text-sm text-muted-foreground'>下書き • 2024/04/15 - 2024/05/15</p>
                    </div>
                    <Button variant='outline' size='sm'>
                      <Eye className='h-4 w-4 mr-2' />
                      詳細
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>クイックアクション</CardTitle>
                <CardDescription>よく使用される操作</CardDescription>
              </CardHeader>
              <CardContent>
                <div className='grid grid-cols-2 gap-4'>
                  <Button className='h-20 flex-col'>
                    <Plus className='h-6 w-6 mb-2' />
                    新しいキャンペーン
                  </Button>
                  <Button variant='outline' className='h-20 flex-col'>
                    <Gift className='h-6 w-6 mb-2' />
                    クーポン作成
                  </Button>
                  <Button variant='outline' className='h-20 flex-col'>
                    <FileText className='h-6 w-6 mb-2' />
                    ページ作成
                  </Button>
                  <Button variant='outline' className='h-20 flex-col'>
                    <RotateCcw className='h-6 w-6 mb-2' />
                    ルーレット設定
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value='campaigns' className='space-y-6'>
          <div className='flex justify-between items-center'>
            <h2 className='text-2xl font-bold'>キャンペーン管理</h2>
            <Button>
              <Plus className='h-4 w-4 mr-2' />
              新しいキャンペーン
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>キャンペーン一覧</CardTitle>
              <CardDescription>作成済みのキャンペーンを管理します</CardDescription>
            </CardHeader>
            <CardContent>
              <p className='text-center text-muted-foreground py-8'>キャンペーンデータを読み込み中...</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='coupons' className='space-y-6'>
          <div className='flex justify-between items-center'>
            <h2 className='text-2xl font-bold'>クーポン管理</h2>
            <Button>
              <Plus className='h-4 w-4 mr-2' />
              新しいクーポン
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>クーポン一覧</CardTitle>
              <CardDescription>発行済みのクーポンを管理します</CardDescription>
            </CardHeader>
            <CardContent>
              <p className='text-center text-muted-foreground py-8'>クーポンデータを読み込み中...</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='roulette' className='space-y-6'>
          <div className='flex justify-between items-center'>
            <h2 className='text-2xl font-bold'>ルーレット管理</h2>
            <Button>
              <Plus className='h-4 w-4 mr-2' />
              新しいルーレット
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>ルーレット設定一覧</CardTitle>
              <CardDescription>ルーレットシステムを管理します</CardDescription>
            </CardHeader>
            <CardContent>
              <p className='text-center text-muted-foreground py-8'>ルーレットデータを読み込み中...</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='pages' className='space-y-6'>
          <div className='flex justify-between items-center'>
            <h2 className='text-2xl font-bold'>ページ管理</h2>
            <Button>
              <Plus className='h-4 w-4 mr-2' />
              新しいページ
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>ページ一覧</CardTitle>
              <CardDescription>CMS ページを管理します</CardDescription>
            </CardHeader>
            <CardContent>
              <p className='text-center text-muted-foreground py-8'>ページデータを読み込み中...</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value='settings' className='space-y-6'>
          <h2 className='text-2xl font-bold'>システム設定</h2>
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
            <Card>
              <CardHeader>
                <CardTitle>組織設定</CardTitle>
                <CardDescription>組織の基本情報を設定します</CardDescription>
              </CardHeader>
              <CardContent>
                <p className='text-center text-muted-foreground py-8'>設定フォームを準備中...</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>通知設定</CardTitle>
                <CardDescription>システム通知を設定します</CardDescription>
              </CardHeader>
              <CardContent>
                <p className='text-center text-muted-foreground py-8'>通知設定を準備中...</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

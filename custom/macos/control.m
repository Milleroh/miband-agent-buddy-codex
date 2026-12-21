#import <Cocoa/Cocoa.h>
#import <WebKit/WebKit.h>
static NSString *file(void){return [NSHomeDirectory() stringByAppendingPathComponent:@"Library/Application Support/io.github.jamesgzm.miband-agent-buddy/desk-display.flag"];}
static NSString *quotaFile(void){return [[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"codex-quota.flag"];}
@interface BuddyDeskControl : NSObject <WKScriptMessageHandlerWithReply>
@end
@implementation BuddyDeskControl
-(void)userContentController:(WKUserContentController*)ctrl didReceiveScriptMessage:(WKScriptMessage*)msg replyHandler:(void (^)(id,NSString*))reply {
 if(!msg.frameInfo.mainFrame||![msg.frameInfo.securityOrigin.protocol isEqual:@"tauri"]||![msg.frameInfo.securityOrigin.host isEqual:@"localhost"]||![msg.body isKindOfClass:NSNumber.class]){reply(nil,@"invalid");return;}
 if([msg.name isEqual:@"bandScreen"]){
  NSInteger index=[msg.body integerValue];
  if(index<0||index>2){reply(nil,@"invalid");return;}
  NSData *data=[NSJSONSerialization dataWithJSONObject:@{@"page":@(index),@"at":@((long long)(NSDate.date.timeIntervalSince1970*1000))} options:0 error:nil];
  BOOL written=[data writeToFile:[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"screen-request.json"] atomically:YES];
  reply(@(written),nil);return;
 }
 BOOL v=[msg.body boolValue];
 BOOL ok=[(v?@"1":@"0") writeToFile:([msg.name isEqual:@"quotaDisplay"]?quotaFile():file()) atomically:YES encoding:NSUTF8StringEncoding error:nil];
 reply(ok?@(v):nil,ok?nil:@"save failed");
}
-(void)visit:(NSView*)view {
 if([view isKindOfClass:WKWebView.class]){
 WKWebView *web=(WKWebView*)view;
 if(web.loading)return;
 if(![web.URL.scheme isEqual:@"tauri"]||![web.URL.host isEqual:@"localhost"])return;
 static NSHashTable *seen; if(!seen)seen=[NSHashTable weakObjectsHashTable];
 if(![seen containsObject:web]){
 WKContentWorld *world=[WKContentWorld worldWithName:@"BuddyDeskUI"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"deskHold"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"quotaDisplay"];
 [web.configuration.userContentController addScriptMessageHandlerWithReply:self contentWorld:world name:@"bandScreen"];
 [seen addObject:web];
 }
 if(!web.window.visible)return;
 {
 WKContentWorld *world=[WKContentWorld worldWithName:@"BuddyDeskUI"];
 static NSString *base;
 if(!base)base=[NSString stringWithContentsOfFile:[NSBundle.mainBundle.resourcePath stringByAppendingPathComponent:@"control.js"] encoding:NSUTF8StringEncoding error:nil];
 NSString *src=base;
 NSString *snapshot=[NSString stringWithContentsOfFile:[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"screen-preview.json"] encoding:NSUTF8StringEncoding error:nil];
 if(snapshot.length>0&&snapshot.length<2048){
  NSString *encoded=[[snapshot dataUsingEncoding:NSUTF8StringEncoding] base64EncodedStringWithOptions:0];
  src=[NSString stringWithFormat:@"window.deskData=JSON.parse(atob('%@'));\n%@",encoded,src];
 }
 BOOL qoff=[[NSString stringWithContentsOfFile:quotaFile() encoding:NSUTF8StringEncoding error:nil] isEqual:@"0"];
 src=[src stringByReplacingOccurrencesOfString:@"QUOTA_START" withString:qoff?@"false":@"true"];
 BOOL off=[[NSString stringWithContentsOfFile:file() encoding:NSUTF8StringEncoding error:nil] isEqual:@"0"];
 [web evaluateJavaScript:[src stringByReplacingOccurrencesOfString:@"INITIAL" withString:off?@"false":@"true"] inFrame:nil inContentWorld:world completionHandler:nil];

 }
 return;
 }
 for(NSView *child in view.subviews)[self visit:child];
}
@end
#import <CoreGraphics/CoreGraphics.h>
static BOOL displaysDark(void){
 CGDirectDisplayID ids[64]; uint32_t count=0;
 if(CGGetOnlineDisplayList(64,ids,&count)!=kCGErrorSuccess)return NO;
 for(uint32_t i=0;i<count;i++)if(!CGDisplayIsAsleep(ids[i])&&CGDisplayIsActive(ids[i]))return NO;
 return YES;
}
static void powerFlag(BOOL dark){
 NSString *path=[[file() stringByDeletingLastPathComponent] stringByAppendingPathComponent:@"mac-asleep.flag"];
 [(dark?@"1":@"0") writeToFile:path atomically:YES encoding:NSUTF8StringEncoding error:nil];
}
static void observeDisplay(void){
 NSNotificationCenter *nc=NSWorkspace.sharedWorkspace.notificationCenter;
 __block BOOL sleeping=NO;
 powerFlag(displaysDark());
 for(NSNotificationName name in @[NSWorkspaceScreensDidSleepNotification,NSWorkspaceWillSleepNotification,NSWorkspaceDidWakeNotification,NSWorkspaceScreensDidWakeNotification]){
  [nc addObserverForName:name object:nil queue:NSOperationQueue.mainQueue usingBlock:^(NSNotification *note){
   if([note.name isEqual:NSWorkspaceWillSleepNotification])sleeping=YES;
   if([note.name isEqual:NSWorkspaceDidWakeNotification]||[note.name isEqual:NSWorkspaceScreensDidWakeNotification])sleeping=NO;
   if([note.name isEqual:NSWorkspaceScreensDidSleepNotification]||sleeping)powerFlag(YES);
   else if([note.name isEqual:NSWorkspaceScreensDidWakeNotification])powerFlag(NO);
   else powerFlag(displaysDark());
  }];
 }
}
__attribute__((constructor)) static void installDeskControl(void){
 if([NSProcessInfo.processInfo.arguments containsObject:@"--buddy-cli"])return;
 dispatch_async(dispatch_get_main_queue(),^{
 observeDisplay();
 dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 2*NSEC_PER_SEC),dispatch_get_main_queue(),^{
   NSImage *icon=[[NSImage alloc] initWithContentsOfFile:[NSBundle.mainBundle pathForResource:@"Buddy" ofType:@"icns"]];
   if(icon){
     NSApp.applicationIconImage=icon;
   }
 });
 BuddyDeskControl *ctrl=[BuddyDeskControl new];
 [NSTimer scheduledTimerWithTimeInterval:1.5 repeats:YES block:^(NSTimer*t){for(NSWindow *win in NSApp.windows)if(win.visible)[ctrl visit:win.contentView];}];
 });
}

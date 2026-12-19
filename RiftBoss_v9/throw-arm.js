// Local artwork coordinates are unmirrored. The combat camera flips the completed pose.
;(() => {
  'use strict'
  const rigs = {
    2: {
      flame:[.243,-.087], shoulder:[763,634], elbow:[777,653],
      colors:['#090924','#131144','#28276a','#434690'],
      limb:'M752 671 Q765 621 797 611 L816 602 Q820 579 844 565 L852 562 L837 523 L848 480 L869 465 L871 449 L888 454 L908 438 L911 425 L927 423 L932 409 L976 407 L1017 498 L1011 561 L977 597 L905 618 Q928 635 912 663 Q924 690 897 706 Q868 743 838 724 L830 707 L774 681Z',
      under:'M764 672 Q820 678 900 711 L915 731 L877 747 Q845 725 802 709 L765 703Z',
      patch:'#171447', tilt:[-.21,.99]
    },
    3: {
      flame:[.24,-.085], shoulder:[754,634], elbow:[779,672],
      colors:['#160719','#48051c','#a40a31','#e81848'],
      limb:'M750 688 Q746 643 789 636 L810 626 L818 612 L839 607 L855 584 Q810 563 828 520 L841 495 L865 471 L882 438 L900 423 L908 385 L953 373 L974 418 L971 455 Q993 442 999 448 L996 471 L1016 456 Q1059 514 1017 558 L977 597 Q961 620 933 632 L883 639 L881 662 L861 665 L831 701 Q857 738 809 744 Q790 738 782 710 L761 700Z',
      wing:'M765 658 Q939 549 974 394 L998 400 L1062 536 L1013 647 L906 672 L847 672 L816 732Z',
      under:'M743 712 L747 661 Q768 659 852 707 L865 755 L796 739Z',
      patch:'#4c1026', tilt:[-.26,1.06]
    },
    4: {
      flame:[.232,-.108], shoulder:[742,604], elbow:[770,651],
      colors:['#0d0711','#201322','#392235','#613950'],
      limb:'M770 654 Q770 637 783 626 L809 601 Q824 556 843 569 L862 543 L875 540 Q835 523 845 475 L859 449 L882 420 L874 407 L912 383 L919 348 L985 343 L980 445 Q1002 425 1007 484 L975 554 Q947 602 877 599 L874 607 Q899 614 886 641 Q904 653 886 672 Q897 687 886 702 Q887 721 882 732 Q900 764 873 770 L816 735 L784 662Z',
      wing:'M754 571 Q917 512 989 387 L1011 413 L1005 548 L952 605 L903 662 L874 670 L856 766 L813 725 L770 634Z',
      under:'M744 672 L773 620 Q838 660 870 766 L867 783 L821 756Z',
      patch:'#291325', tilt:[-.19,1.02]
    }
  }
  const cache = new WeakMap()
  function surface(w,h) {
    const cv=document.createElement('canvas')
    cv.width=w;cv.height=h
    return cv.getContext('2d')
  }
  function split(img,b,r) {
    // Extract the palm, spell and embroidered cuff together so they move as one.
    const arm=surface(348,472),body=surface(b.w,b.h)
    const mask=new Path2D(r.limb)
    arm.translate(-722,-322);arm.clip(mask);arm.drawImage(img,0,0)
    body.translate(-b.x,-b.y)
    body.drawImage(img,0,0)
    body.save();body.globalCompositeOperation='destination-out'
    body.lineJoin='round';body.lineWidth=2
    body.fill(mask);body.stroke(mask);body.restore()
    // Reconstruct only the wing and trim occluded by the idle glove and flame.
    body.save();body.globalCompositeOperation='destination-over'
    body.strokeStyle='#0d0514';body.lineWidth=8
    body.fillStyle=r.patch;body.fill(new Path2D(r.under));body.stroke(new Path2D(r.under))
    if(r.wing) {
      body.clip(new Path2D(r.wing))
      const hot=r===rigs[3]
      const slab=(path,col)=>{body.fillStyle=col;body.fill(new Path2D(path))}
      if(hot) {
        slab('M799 641 Q935 587 974 394 L998 416 Q969 560 1019 609 Q965 567 894 667 Q874 631 799 641Z','#160719')
        slab('M987 416 Q944 517 1014 548 L1003 577 Q959 553 986 431Z','#421231')
        slab('M987 414 Q966 486 1019 545 L1031 503 L1001 421Z','#710025')
        slab('M806 650 Q951 593 986 406 Q899 584 894 697Z','#340f2c')
        slab('M981 427 Q926 561 894 707 Q912 485 981 427Z','#761132')
        slab('M806 634 Q954 577 982 384 L1012 408 L1056 667 L804 682Z','#a8002d')
      } else {
        slab('M766 582 Q926 519 980 400 Q921 505 871 702 L848 652 Q829 609 769 596Z','#1d0e1e')
        slab('M800 619 Q852 586 900 524 Q862 613 859 660Z','#760626')
        slab('M758 574 Q938 491 979 390 L1032 650 L910 633 Q884 638 866 707 L779 643Z','#4e0b23')
      }
      body.fillStyle='#180b1a';body.fillRect(744,368,301,358)
    }
    body.restore()
    const result={body:body.canvas,arm:arm.canvas}
    cache.set(img,result)
    return result
  }
  function offset(wind,swing) {
    return [-.014*wind+.112*swing,-.092*wind+.112*swing]
  }
  function draw(c,img,b,tier,h,wind=0,swing=0) {
    const r=rigs[tier],w=h*b.w/b.h
    if(!r||(!wind&&!swing)) {
      c.drawImage(img,b.x,b.y,b.w,b.h,-w/2,-h/2,w,h)
      return
    }
    const layers=cache.get(img)||split(img,b,r)
    const [dx,dy]=offset(wind,swing)
    const px=b.x+b.w/2+b.h*r.flame[0],py=b.y+b.h/2+b.h*r.flame[1]
    const angle=r.tilt[0]*wind+r.tilt[1]*swing
    const cos=Math.cos(angle),sin=Math.sin(angle)
    const fx=px+dx*b.h,fy=py+dy*b.h
    const ex=fx+(r.elbow[0]-px)*cos-(r.elbow[1]-py)*sin
    const ey=fy+(r.elbow[0]-px)*sin+(r.elbow[1]-py)*cos
    c.save()
    c.scale(h/b.h,h/b.h)
    c.translate(-b.x-b.w/2,-b.y-b.h/2)
    c.drawImage(layers.body,b.x,b.y)
    c.save()
    c.shadowColor='transparent'
    // Rounded upper sleeve articulates between the fixed pauldron and the elbow.
    const [sx,sy]=r.shoulder
    const bend=Math.min(1,Math.hypot(dx,dy)*28)
    c.save()
    c.translate(ex,ey);c.scale(.62+.38*bend,.62+.38*bend);c.translate(-ex,-ey)
    c.fillStyle=r.colors[0];c.beginPath();c.arc(ex,ey,34,0,Math.PI*2);c.fill()
    c.fillStyle=r.colors[1];c.beginPath();c.arc(ex,ey,29,0,Math.PI*2);c.fill()
    c.restore()
    c.translate(sx,sy);c.rotate(Math.atan2(ey-sy,ex-sx));c.scale(1,.56+.44*bend)
    const reach=Math.hypot(ex-sx,ey-sy)
    c.lineCap='round'
    for (let i=0;i<4;i++) {
      c.beginPath();c.moveTo(0,-[0,0,6,16][i]);c.quadraticCurveTo(.6*reach,8-[0,0,6,16][i],reach,-[0,0,6,16][i])
      c.strokeStyle=r.colors[i];c.lineWidth=[72,62,42,9][i];c.stroke()
    }
    c.restore()
    c.translate(fx,fy);c.rotate(angle)
    c.drawImage(layers.arm,722-px,322-py)
    c.restore()
  }
  window.RiftArm={draw,offset}
})()
